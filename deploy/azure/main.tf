# NexAITrace on Azure: Container Apps + Azure Database for PostgreSQL (Flexible Server).
#   terraform init && terraform apply -var image=ghcr.io/nexaitrace/nexaitrace:0.2.5 -var admin_email=you@company.com
# Creates: resource group, Log Analytics, Container Apps environment, the app (HTTPS on its own address), PostgreSQL
# with a random password. The database accepts connections only from Azure services (no public clients); for a
# fully private set-up, use a virtual network (see README.md). Roughly the smallest sizes: change them for real load.

terraform {
  required_version = ">= 1.2"
  required_providers {
    azurerm = { source = "hashicorp/azurerm", version = "~> 3.117" }
    random  = { source = "hashicorp/random", version = "~> 3.6" }
  }
}

provider "azurerm" {
  features {}
}

variable "name" {
  description = "Prefix for every resource name (lower case, letters and digits)"
  type        = string
  default     = "nexaitrace"
}

variable "location" {
  description = "Azure region, e.g. centralindia"
  type        = string
  default     = "centralindia"
}

variable "image" {
  description = "NexAITrace image, e.g. ghcr.io/nexaitrace/nexaitrace:0.2.5"
  type        = string
}

variable "registry_username" {
  description = "Only for a private image: user for its registry (for ghcr.io, the GitHub user)"
  type        = string
  default     = ""
}

variable "registry_password" {
  description = "Only for a private image: token with read access to it"
  type        = string
  default     = ""
  sensitive   = true
}

variable "admin_email" {
  description = "The first NexAITrace admin. Their password is the output first_admin_password (change it after signing in)."
  type        = string
}

variable "licence_key" {
  description = "Team or Business licence key (blank: Community edition)"
  type        = string
  default     = ""
  sensitive   = true
}

variable "postgres_sku" {
  description = "PostgreSQL size: B_Standard_B1ms is the smallest; GP_Standard_D2ds_v5 for production load"
  type        = string
  default     = "B_Standard_B1ms"
}

variable "retention_days" {
  type    = number
  default = 30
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

resource "azurerm_resource_group" "rg" {
  name     = "${var.name}-rg"
  location = var.location
}

resource "azurerm_log_analytics_workspace" "logs" {
  name                = "${var.name}-logs"
  location            = azurerm_resource_group.rg.location
  resource_group_name = azurerm_resource_group.rg.name
  sku                 = "PerGB2018"
  retention_in_days   = 30
}

resource "azurerm_postgresql_flexible_server" "db" {
  name                          = "${var.name}-db"
  location                      = azurerm_resource_group.rg.location
  resource_group_name           = azurerm_resource_group.rg.name
  version                       = "16"
  sku_name                      = var.postgres_sku
  storage_mb                    = 32768
  administrator_login           = "nexaitrace"
  administrator_password        = random_password.db.result
  backup_retention_days         = 7
  public_network_access_enabled = true
  zone                          = "1"
}

# 0.0.0.0 here means "Azure services only", not the whole internet.
resource "azurerm_postgresql_flexible_server_firewall_rule" "azure_services" {
  name             = "azure-services"
  server_id        = azurerm_postgresql_flexible_server.db.id
  start_ip_address = "0.0.0.0"
  end_ip_address   = "0.0.0.0"
}

resource "azurerm_postgresql_flexible_server_database" "nexaitrace" {
  name      = "nexaitrace"
  server_id = azurerm_postgresql_flexible_server.db.id
  charset   = "UTF8"
  collation = "en_US.utf8"
}

resource "azurerm_container_app_environment" "env" {
  name                       = "${var.name}-env"
  location                   = azurerm_resource_group.rg.location
  resource_group_name        = azurerm_resource_group.rg.name
  log_analytics_workspace_id = azurerm_log_analytics_workspace.logs.id
}

locals {
  database_url = "postgresql://nexaitrace:${random_password.db.result}@${azurerm_postgresql_flexible_server.db.fqdn}:5432/nexaitrace?sslmode=require"
}

resource "azurerm_container_app" "app" {
  name                         = var.name
  container_app_environment_id = azurerm_container_app_environment.env.id
  resource_group_name          = azurerm_resource_group.rg.name
  revision_mode                = "Single"

  secret {
    name  = "database-url"
    value = local.database_url
  }
  secret {
    name  = "secret-key"
    value = random_password.secret_key.result
  }
  secret {
    name  = "first-admin-password"
    value = random_password.first_admin.result
  }
  dynamic "secret" {
    for_each = var.licence_key == "" ? [] : [1]
    content {
      name  = "licence-key"
      value = var.licence_key
    }
  }
  dynamic "secret" {
    for_each = var.registry_password == "" ? [] : [1]
    content {
      name  = "registry-password"
      value = var.registry_password
    }
  }
  dynamic "registry" {
    for_each = var.registry_password == "" ? [] : [1]
    content {
      server               = split("/", var.image)[0]
      username             = var.registry_username
      password_secret_name = "registry-password"
    }
  }

  template {
    min_replicas = 1 # background jobs (alerts, roll-ups, retention) need one running copy
    max_replicas = 3
    container {
      name   = "nexaitrace"
      image  = var.image
      cpu    = 0.5
      memory = "1Gi"
      env {
        name        = "DATABASE_URL"
        secret_name = "database-url"
      }
      env {
        name        = "NEXAITRACE_SECRET_KEY"
        secret_name = "secret-key"
      }
      env {
        name  = "NEXAITRACE_ADMIN_EMAIL"
        value = var.admin_email
      }
      env {
        name        = "NEXAITRACE_ADMIN_PASSWORD"
        secret_name = "first-admin-password"
      }
      dynamic "env" {
        for_each = var.licence_key == "" ? [] : [1]
        content {
          name        = "NEXAITRACE_LICENCE_KEY"
          secret_name = "licence-key"
        }
      }
      env {
        name  = "NEXAITRACE_RETENTION_DAYS"
        value = tostring(var.retention_days)
      }
      liveness_probe {
        transport = "HTTP"
        port      = 8000
        path      = "/health"
      }
      readiness_probe {
        transport = "HTTP"
        port      = 8000
        path      = "/ready"
      }
    }
  }

  ingress {
    external_enabled = true
    target_port      = 8000
    transport        = "auto"
    traffic_weight {
      latest_revision = true
      percentage      = 100
    }
  }
}

output "url" {
  value = "https://${azurerm_container_app.app.ingress[0].fqdn}"
}

output "first_admin_password" {
  value     = random_password.first_admin.result
  sensitive = true
}
