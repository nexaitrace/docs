# NexAITrace on AWS: ECS Fargate behind an Application Load Balancer + RDS for PostgreSQL, in the default VPC.
#   terraform init && terraform apply -var image=<account>.dkr.ecr.<region>.amazonaws.com/nexaitrace:0.2.0 \
#     -var admin_email=you@company.com -var certificate_arn=arn:aws:acm:...   (HTTPS; omit for HTTP while testing)
# ECS pulls from ECR or a public registry: copy the NexAITrace image to ECR first (README.md).
# Creates: security groups (the database accepts only the app; the app only the load balancer), RDS PostgreSQL 17
# (encrypted, not public), secrets in Secrets Manager, a log group, the ECS cluster, task and service (1 task always
# on: background jobs), and the load balancer. Smallest sizes: change them for real load.

terraform {
  required_version = ">= 1.2"
  required_providers {
    aws    = { source = "hashicorp/aws", version = "~> 5.70" }
    random = { source = "hashicorp/random", version = "~> 3.6" }
  }
}

variable "region" {
  description = "e.g. ap-south-1 (Mumbai)"
  type        = string
  default     = "ap-south-1"
}

variable "name" {
  type    = string
  default = "nexaitrace"
}

variable "image" {
  description = "NexAITrace image in ECR (or a public registry)"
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

variable "certificate_arn" {
  description = "ACM certificate for HTTPS on the load balancer (blank: HTTP only, for testing)"
  type        = string
  default     = ""
}

variable "db_instance_class" {
  description = "db.t4g.micro is the smallest; db.m7g.large for production load"
  type        = string
  default     = "db.t4g.micro"
}

provider "aws" {
  region = var.region
}

data "aws_vpc" "default" {
  default = true
}

data "aws_subnets" "default" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }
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

# ---------------------------------------------------------------- network rules

resource "aws_security_group" "lb" {
  name   = "${var.name}-lb"
  vpc_id = data.aws_vpc.default.id
  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_security_group" "app" {
  name   = "${var.name}-app"
  vpc_id = data.aws_vpc.default.id
  ingress {
    from_port       = 8000
    to_port         = 8000
    protocol        = "tcp"
    security_groups = [aws_security_group.lb.id]
  }
  egress { # model providers, alert destinations, image pulls
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_security_group" "db" {
  name   = "${var.name}-db"
  vpc_id = data.aws_vpc.default.id
  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.app.id]
  }
}

# ---------------------------------------------------------------- database

resource "aws_db_subnet_group" "db" {
  name       = "${var.name}-db"
  subnet_ids = data.aws_subnets.default.ids
}

resource "aws_db_instance" "db" {
  identifier                = "${var.name}-db"
  engine                    = "postgres"
  engine_version            = "17"
  instance_class            = var.db_instance_class
  allocated_storage         = 20
  max_allocated_storage     = 200
  storage_encrypted         = true
  db_name                   = "nexaitrace"
  username                  = "nexaitrace"
  password                  = random_password.db.result
  db_subnet_group_name      = aws_db_subnet_group.db.name
  vpc_security_group_ids    = [aws_security_group.db.id]
  publicly_accessible       = false
  backup_retention_period   = 7
  deletion_protection       = true
  skip_final_snapshot       = false
  final_snapshot_identifier = "${var.name}-db-final"
}

# ---------------------------------------------------------------- secrets

locals {
  secrets = merge({
    DATABASE_URL              = "postgresql://nexaitrace:${random_password.db.result}@${aws_db_instance.db.address}:5432/nexaitrace?sslmode=require"
    NEXAITRACE_SECRET_KEY     = random_password.secret_key.result
    NEXAITRACE_ADMIN_PASSWORD = random_password.first_admin.result
  }, var.licence_key == "" ? {} : { NEXAITRACE_LICENCE_KEY = var.licence_key })
}

resource "aws_secretsmanager_secret" "s" {
  for_each = toset(concat(["DATABASE_URL", "NEXAITRACE_SECRET_KEY", "NEXAITRACE_ADMIN_PASSWORD"],
  nonsensitive(var.licence_key != "") ? ["NEXAITRACE_LICENCE_KEY"] : []))
  name                    = "${var.name}/${each.value}"
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret_version" "s" {
  for_each      = aws_secretsmanager_secret.s
  secret_id     = each.value.id
  secret_string = local.secrets[each.key]
}

# ---------------------------------------------------------------- ECS

resource "aws_cloudwatch_log_group" "app" {
  name              = "/ecs/${var.name}"
  retention_in_days = 30
}

resource "aws_iam_role" "execution" {
  name = "${var.name}-ecs-execution"
  assume_role_policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Principal = { Service = "ecs-tasks.amazonaws.com" }, Action = "sts:AssumeRole" }]
  })
}

resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role_policy" "read_secrets" {
  name = "read-nexaitrace-secrets"
  role = aws_iam_role.execution.id
  policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = "secretsmanager:GetSecretValue", Resource = [for s in aws_secretsmanager_secret.s : s.arn] }]
  })
}

resource "aws_ecs_cluster" "c" {
  name = var.name
}

resource "aws_ecs_task_definition" "app" {
  family                   = var.name
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = "512"
  memory                   = "1024"
  execution_role_arn       = aws_iam_role.execution.arn
  runtime_platform {
    cpu_architecture        = "ARM64" # the image is built for arm64 and amd64; Graviton costs less
    operating_system_family = "LINUX"
  }
  container_definitions = jsonencode([{
    name         = "nexaitrace"
    image        = var.image
    essential    = true
    portMappings = [{ containerPort = 8000, protocol = "tcp" }]
    environment  = [{ name = "NEXAITRACE_ADMIN_EMAIL", value = var.admin_email }]
    secrets      = [for k, s in aws_secretsmanager_secret.s : { name = k, valueFrom = s.arn }]
    logConfiguration = {
      logDriver = "awslogs"
      options = { "awslogs-group" = aws_cloudwatch_log_group.app.name, "awslogs-region" = var.region,
      "awslogs-stream-prefix" = "nexaitrace" }
    }
  }])
}

resource "aws_lb" "lb" {
  name               = var.name
  load_balancer_type = "application"
  security_groups    = [aws_security_group.lb.id]
  subnets            = data.aws_subnets.default.ids
  idle_timeout       = 300 # streamed model answers through the gateway can take minutes
}

resource "aws_lb_target_group" "app" {
  name        = var.name
  port        = 8000
  protocol    = "HTTP"
  target_type = "ip"
  vpc_id      = data.aws_vpc.default.id
  health_check {
    path    = "/health"
    matcher = "200"
  }
}

resource "aws_lb_listener" "https" {
  count             = var.certificate_arn == "" ? 0 : 1
  load_balancer_arn = aws_lb.lb.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = var.certificate_arn
  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.app.arn
  }
}

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.lb.arn
  port              = 80
  protocol          = "HTTP"
  default_action {
    type             = var.certificate_arn == "" ? "forward" : "redirect"
    target_group_arn = var.certificate_arn == "" ? aws_lb_target_group.app.arn : null
    dynamic "redirect" {
      for_each = var.certificate_arn == "" ? [] : [1]
      content {
        port        = "443"
        protocol    = "HTTPS"
        status_code = "HTTP_301"
      }
    }
  }
}

resource "aws_ecs_service" "app" {
  name            = var.name
  cluster         = aws_ecs_cluster.c.id
  task_definition = aws_ecs_task_definition.app.arn
  desired_count   = 1
  launch_type     = "FARGATE"
  network_configuration {
    subnets          = data.aws_subnets.default.ids
    security_groups  = [aws_security_group.app.id]
    assign_public_ip = true # default VPC has no NAT: the task needs it to pull the image and call providers
  }
  load_balancer {
    target_group_arn = aws_lb_target_group.app.arn
    container_name   = "nexaitrace"
    container_port   = 8000
  }
  depends_on = [aws_lb_listener.http]
}

output "url" {
  value = "${var.certificate_arn == "" ? "http" : "https"}://${aws_lb.lb.dns_name}"
}

output "first_admin_password" {
  value     = random_password.first_admin.result
  sensitive = true
}
