# NexAITrace on Google Cloud: Cloud Run + Cloud SQL for PostgreSQL.
#   terraform init && terraform apply -var project=<gcp-project> -var image=<region>-docker.pkg.dev/<gcp-project>/nexaitrace/nexaitrace:0.2.0 -var admin_email=you@company.com
# Cloud Run only runs images from Artifact Registry (or Docker Hub): copy the NexAITrace image there first (README.md).
# Creates: Cloud SQL (PostgreSQL 17, private to Cloud Run through the Cloud SQL connector, no authorised networks),
# secrets in Secret Manager, a service account, and the Cloud Run service with one instance always on and CPU always
# allocated (background jobs: alerts, roll-ups, retention). Smallest sizes: change them for real load.

terraform {
  required_version = ">= 1.2"
  required_providers {
    google = { source = "hashicorp/google", version = "~> 5.44" }
    random = { source = "hashicorp/random", version = "~> 3.6" }
  }
}

variable "project" {
  description = "Google Cloud project id"
  type        = string
}

variable "region" {
  description = "e.g. asia-south1 (Mumbai)"
  type        = string
  default     = "asia-south1"
}

variable "name" {
  type    = string
  default = "nexaitrace"
}

variable "image" {
  description = "NexAITrace image in Artifact Registry"
  type        = string
}

variable "admin_email" {
  description = "The first NexAITrace admin. Their password is the output first_admin_password (change it after signing in)."
  type        = string
}

variable "licence_key" {
  type      = string
  default   = ""
  sensitive = true
}

variable "db_tier" {
  description = "Cloud SQL machine: db-f1-micro is the smallest (shared core); db-custom-2-7680 for production load"
  type        = string
  default     = "db-f1-micro"
}

variable "deletion_protection" {
  description = "Keep Terraform from deleting the database (set false only for a throwaway test)"
  type        = bool
  default     = true
}

variable "public" {
  description = "Allow unauthenticated access (NexAITrace has its own sign-in; ingestion uses project keys)"
  type        = bool
  default     = true
}

provider "google" {
  project = var.project
  region  = var.region
}

resource "google_project_service" "apis" {
  for_each           = toset(["run.googleapis.com", "sqladmin.googleapis.com", "secretmanager.googleapis.com"])
  service            = each.value
  disable_on_destroy = false
}

resource "random_password" "db" {
  length  = 32
  special = false
}

resource "random_password" "secret_key" {
  length  = 48
  special = false
}

resource "random_password" "first_admin" {
  length  = 20
  special = false
}

resource "google_sql_database_instance" "db" {
  name                = "${var.name}-db"
  database_version    = "POSTGRES_17"
  region              = var.region
  deletion_protection = var.deletion_protection
  settings {
    tier              = var.db_tier
    edition           = "ENTERPRISE"
    availability_type = "ZONAL"
    disk_size         = 20
    disk_autoresize   = true
    backup_configuration {
      enabled = true
    }
    ip_configuration {
      ipv4_enabled = true # reached only through the Cloud SQL connector: no authorised networks
      ssl_mode     = "ENCRYPTED_ONLY"
    }
  }
  depends_on = [google_project_service.apis]
}

# ABANDON: on destroy these go with the instance (deleting them first failed while connections were still closing).
resource "google_sql_database" "nexaitrace" {
  name            = "nexaitrace"
  instance        = google_sql_database_instance.db.name
  deletion_policy = "ABANDON"
}

resource "google_sql_user" "nexaitrace" {
  name            = "nexaitrace"
  instance        = google_sql_database_instance.db.name
  password        = random_password.db.result
  deletion_policy = "ABANDON"
}

resource "google_service_account" "run" {
  account_id   = "${var.name}-run"
  display_name = "NexAITrace on Cloud Run"
}

resource "google_project_iam_member" "sql_client" {
  project = var.project
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${google_service_account.run.email}"
}

locals {
  secrets = merge({
    "database-url"         = "postgresql://nexaitrace:${random_password.db.result}@/nexaitrace?host=/cloudsql/${google_sql_database_instance.db.connection_name}"
    "secret-key"           = random_password.secret_key.result
    "first-admin-password" = random_password.first_admin.result
  }, var.licence_key == "" ? {} : { "licence-key" = var.licence_key })
  # Which secrets exist must not itself be secret (Terraform can't loop over sensitive values).
  has_licence  = nonsensitive(var.licence_key != "")
  secret_names = concat(["database-url", "secret-key", "first-admin-password"], local.has_licence ? ["licence-key"] : [])
  secret_env = merge({
    DATABASE_URL              = "database-url"
    NEXAITRACE_SECRET_KEY     = "secret-key"
    NEXAITRACE_ADMIN_PASSWORD = "first-admin-password"
  }, local.has_licence ? { NEXAITRACE_LICENCE_KEY = "licence-key" } : {})
}

resource "google_secret_manager_secret" "s" {
  for_each  = toset(local.secret_names)
  secret_id = "${var.name}-${each.value}"
  replication {
    auto {}
  }
  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_version" "s" {
  for_each    = google_secret_manager_secret.s
  secret      = each.value.id
  secret_data = local.secrets[each.key]
}

resource "google_secret_manager_secret_iam_member" "run_reads" {
  for_each  = google_secret_manager_secret.s
  secret_id = each.value.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.run.email}"
}

resource "google_cloud_run_v2_service" "app" {
  name     = var.name
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.run.email
    scaling {
      min_instance_count = 1
      max_instance_count = 3
    }
    volumes {
      name = "cloudsql"
      cloud_sql_instance {
        instances = [google_sql_database_instance.db.connection_name]
      }
    }
    containers {
      image = var.image
      ports {
        container_port = 8000
      }
      resources {
        limits   = { cpu = "1", memory = "1Gi" }
        cpu_idle = false # CPU always allocated: background jobs keep running between requests
      }
      volume_mounts {
        name       = "cloudsql"
        mount_path = "/cloudsql"
      }
      env {
        name  = "NEXAITRACE_ADMIN_EMAIL"
        value = var.admin_email
      }
      dynamic "env" {
        for_each = local.secret_env
        content {
          name = env.key
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.s[env.value].secret_id
              version = "latest"
            }
          }
        }
      }
      startup_probe {
        http_get {
          path = "/health"
        }
      }
      liveness_probe {
        http_get {
          path = "/health"
        }
      }
    }
  }
  depends_on = [google_secret_manager_secret_version.s, google_secret_manager_secret_iam_member.run_reads,
  google_project_iam_member.sql_client]
}

resource "google_cloud_run_v2_service_iam_member" "public" {
  count    = var.public ? 1 : 0
  name     = google_cloud_run_v2_service.app.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}

output "url" {
  value = google_cloud_run_v2_service.app.uri
}

output "first_admin_password" {
  value     = random_password.first_admin.result
  sensitive = true
}
