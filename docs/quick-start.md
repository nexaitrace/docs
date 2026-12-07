# Quick start

About ten minutes from nothing to your first trace, on a laptop or a small VM with Docker.

Using an AI coding agent (Claude Code, Cursor, GitHub Copilot...)? Ask it: *"Install NexAITrace and connect this app,
following https://github.com/nexaitrace/docs/blob/main/install/AGENTS.md"*. It does the steps below without the browser (the first project and its key come from
`NEXAITRACE_FIRST_PROJECT` and `NEXAITRACE_FIRST_PROJECT_KEY` in `.env`).

## 1. Run NexAITrace

You need Docker with Compose. In an empty folder:

```bash
curl -O https://raw.githubusercontent.com/nexaitrace/docs/main/install/docker-compose.yml
curl -o .env https://raw.githubusercontent.com/nexaitrace/docs/main/install/env.example
# in .env: NEXAITRACE_SECRET_KEY (a long random string) and POSTGRES_PASSWORD
#   python -c "import secrets; print(secrets.token_urlsafe(48))"   makes a good one for each
docker compose up -d
docker compose logs nexaitrace     # first start: shows a one-time setup code
```

Open `http://localhost:8000`. The first time, the setup page asks for that code and creates the first admin. (Or put
`NEXAITRACE_ADMIN_EMAIL` and `NEXAITRACE_ADMIN_PASSWORD` in `.env` before the first start.)

## 2. Create a project

(Skip this if you set `NEXAITRACE_FIRST_PROJECT` and `NEXAITRACE_FIRST_PROJECT_KEY` in `.env` before the first start:
that project and key exist already.)

On **Projects**, create one (for example `support-bot`) and copy its **ingestion key** (`nxt_...`). It is shown once.

## 3. Check the connection

```bash
curl -O http://localhost:8000/download/nexaitrace_run.py
export NEXAITRACE_ENDPOINT=http://localhost:8000 NEXAITRACE_KEY=nxt_...
python nexaitrace_run.py --check
# OK: NexAITrace accepted a test span (HTTP 200).
```

## 4. Send real traces: choose one

**Python agent, no code changes** (zero-code OpenTelemetry):

```bash
pip install opentelemetry-distro opentelemetry-exporter-otlp
opentelemetry-bootstrap -a install          # instrumentations for the libraries you have installed
python nexaitrace_run.py --service support-bot -- python app.py
```

**Only change the model client's base URL** (the [gateway](https://github.com/nexaitrace/docs/blob/main/docs/gateway.md)):

```python
client = OpenAI(base_url="http://localhost:8000/gateway/openai/v1",
                default_headers={"x-nexaitrace-key": "nxt_...", "x-nexaitrace-service": "support-bot"})
```

**Your own OpenTelemetry set-up:** set the standard variables (see [frameworks](https://github.com/nexaitrace/docs/blob/main/docs/frameworks.md)).

## 5. Look around

Run your agent once and reload: runs appear within seconds. **Traces** shows each run step by step, **Overview**
the health of the project, **Cost** where the money goes. Then set up [alerts](https://github.com/nexaitrace/docs/blob/main/docs/alerts.md).
