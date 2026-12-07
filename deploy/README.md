# Deploying NexAITrace

NexAITrace is one container (`ghcr.io/nexaitrace/nexaitrace`, amd64 and arm64) plus PostgreSQL 14 or newer. Pick the
set-up that matches where your apps run.

| Set-up | Folder | Status |
|---|---|---|
| Docker Compose on a VM or laptop (app + its own Postgres) | `../docker-compose.yml` | The set-up behind demo.nexaitrace.com |
| Azure: Container Apps + Azure Database for PostgreSQL | `azure/` | Terraform, checked with `terraform validate`; not yet applied in a real subscription |
| Google Cloud: Cloud Run + Cloud SQL | `gcp-cloudrun/` | **Tested for real on 28 Nov 2026** (asia-south1): created in about 15 minutes, first admin signed in, traces sent and shown, then destroyed |
| AWS: ECS Fargate + load balancer + RDS | `aws/` | Terraform, checked with `terraform validate`; not yet applied in a real account |
| Kubernetes (AKS, EKS, GKE, any cluster) + your PostgreSQL | `helm/nexaitrace/` | Helm chart, checked with `helm lint` and `helm template`; not yet installed on a real cluster |

Every template creates the database with a random password, keeps secrets in the cloud's secret store, runs one copy
of the app at all times (alerts, roll-ups and retention run in the background), and makes the first admin from
`admin_email`; its password is the output `first_admin_password` (`terraform output -raw first_admin_password`).
Sign in and change it.

## Azure

```bash
cd azure
terraform init
terraform apply -var image=ghcr.io/nexaitrace/nexaitrace:0.2.5 -var admin_email=you@company.com
# private image: also -var registry_username=<github-user> -var registry_password=<token with read:packages>
```

The database accepts connections from Azure services only. For a fully private set-up, put the Container Apps
environment in a virtual network with the database on a delegated subnet.

## Google Cloud (Cloud Run)

Cloud Run runs images from Artifact Registry, so copy the image there first (or build it there from the source with
`gcloud builds submit . --tag asia-south1-docker.pkg.dev/<project>/nexaitrace/nexaitrace:0.2.5`):

```bash
gcloud artifacts repositories create nexaitrace --repository-format=docker --location=asia-south1
docker pull ghcr.io/nexaitrace/nexaitrace:0.2.5
docker tag ghcr.io/nexaitrace/nexaitrace:0.2.5 asia-south1-docker.pkg.dev/<project>/nexaitrace/nexaitrace:0.2.5
docker push asia-south1-docker.pkg.dev/<project>/nexaitrace/nexaitrace:0.2.5
cd gcp-cloudrun
terraform init
terraform apply -var project=<project> -var admin_email=you@company.com \
  -var image=asia-south1-docker.pkg.dev/<project>/nexaitrace/nexaitrace:0.2.5
```

The service keeps one instance with CPU always allocated (Cloud Run would otherwise pause the background jobs).

## AWS (ECS Fargate)

ECS pulls from ECR, so copy the image there first:

```bash
aws ecr create-repository --repository-name nexaitrace
aws ecr get-login-password | docker login --username AWS --password-stdin <account>.dkr.ecr.ap-south-1.amazonaws.com
docker pull ghcr.io/nexaitrace/nexaitrace:0.2.5
docker tag ghcr.io/nexaitrace/nexaitrace:0.2.5 <account>.dkr.ecr.ap-south-1.amazonaws.com/nexaitrace:0.2.5
docker push <account>.dkr.ecr.ap-south-1.amazonaws.com/nexaitrace:0.2.5
cd aws
terraform init
terraform apply -var image=<account>.dkr.ecr.ap-south-1.amazonaws.com/nexaitrace:0.2.5 \
  -var admin_email=you@company.com -var certificate_arn=<ACM certificate for your domain>
```

It uses the default VPC (tasks get a public IP to reach model providers, since the default VPC has no NAT); the
database is not public and accepts only the app. For production, use your own VPC with private subnets and a NAT.

## Kubernetes (Helm)

The chart (also at `https://raw.githubusercontent.com/nexaitrace/docs/main/install/nexaitrace-0.1.2.tgz`) runs the app only: bring a managed PostgreSQL 14+ (Azure Database for PostgreSQL, RDS, Cloud SQL...).
Create a Secret with the secret settings first; every key in it becomes an environment variable:

```bash
kubectl create secret generic nexaitrace \
  --from-literal=NEXAITRACE_SECRET_KEY="$(python -c 'import secrets; print(secrets.token_urlsafe(48))')" \
  --from-literal=DATABASE_URL='postgresql://user:password@host:5432/nexaitrace?sslmode=require' \
  --from-literal=NEXAITRACE_ADMIN_PASSWORD='choose-a-long-one'
helm install nexaitrace https://raw.githubusercontent.com/nexaitrace/docs/main/install/nexaitrace-0.1.2.tgz \
  --set env.NEXAITRACE_ADMIN_EMAIL=you@example.com \
  --set env.NEXAITRACE_PUBLIC_URL=https://nexaitrace.example.com \
  --set ingress.enabled=true --set ingress.host=nexaitrace.example.com
```

Plain settings go under `env` in `values.yaml`; the licence key, SSO client secret and encryption key go in the
Secret. The chart keeps one copy of the app (background jobs run inside it), runs it as a non-root user, and checks
`/health` (liveness, never touches the database) and `/ready` (readiness).

## Upgrading

Change the image tag (Terraform: `-var image=...:<new version>`; Compose: the tag in `.env`) and apply. The database
is upgraded when the new version starts. Back up PostgreSQL first: every template turns on the cloud's automatic
backups.
