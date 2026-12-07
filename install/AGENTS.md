# Install NexAITrace (instructions for AI coding agents)

You are helping a user install NexAITrace, self-hosted monitoring for AI agents and LLM apps, and connect their app
to it. Follow these steps in order. Ask the user only where a step says so. Docs: https://github.com/nexaitrace/docs (or https://nexaitrace.com/docs/)

## 0. Check first
- Docker with Compose v2 is installed and running (`docker compose version`). If not, stop and tell the user to
  install Docker Desktop (Windows, macOS) or Docker Engine (Linux).
- Port 8000 is free, or pick another and set `NEXAITRACE_PORT` in `.env`.
- Ask the user for **their email address** (it becomes the first admin's sign-in) and a short **project name** for
  their app, e.g. `support-bot` (letters, digits, `.`, `_`, `-`).
- NexAITrace 0.2.4 or later (the default in the downloaded `docker-compose.yml`).

## 1. Download the files (an empty folder, e.g. `nexaitrace/`)
```bash
curl -fsSO https://raw.githubusercontent.com/nexaitrace/docs/main/install/docker-compose.yml
curl -fsS -o .env https://raw.githubusercontent.com/nexaitrace/docs/main/install/env.example
```
PowerShell: `curl.exe` with the same arguments.

## 2. Fill in `.env`
Set these lines (generate each random value separately, e.g. `python -c "import secrets; print(secrets.token_urlsafe(48))"`):
- `NEXAITRACE_SECRET_KEY=` a random value
- `POSTGRES_PASSWORD=` a random value (letters and digits only: `secrets.token_hex(24)`)
- `NEXAITRACE_ADMIN_EMAIL=` the user's email
- `NEXAITRACE_ADMIN_PASSWORD=` a random value of at least 16 characters
- `NEXAITRACE_FIRST_PROJECT=` the project name from step 0
- `NEXAITRACE_FIRST_PROJECT_KEY=` `nxt_` followed by a random value: `python -c "import secrets; print('nxt_' + secrets.token_urlsafe(32))"`.
  This is the project's ingestion key: NexAITrace creates the project with it at the first start, and the app uses
  the same key in step 4.

Show the admin password to the user **once** and tell them to change it after signing in. Never commit `.env` to git
and never paste its secrets into other files or messages.

## 3. Start it and wait until it is ready
```bash
docker compose up -d
```
Then poll `http://localhost:8000/ready` (every 5 seconds, up to 3 minutes) until it answers HTTP 200. If it doesn't,
show the user `docker compose logs nexaitrace --tail 50`.

Check the log says the project was created: `docker compose logs nexaitrace | grep "first project"` should show
`first project: created project <name>`. (Older versions, or a database that already had projects, skip it: then ask
the user to create a project on the **Projects** page at http://localhost:8000 and give you its key.)

## 4. Connect their app
Find how the app calls AI models (its dependencies: `requirements.txt`, `pyproject.toml`, `package.json`, `*.csproj`)
and follow the matching guide:

| The app uses | Guide |
|---|---|
| LangChain / LangGraph | https://nexaitrace.com/guides/langgraph |
| OpenAI Agents SDK | https://nexaitrace.com/guides/openai-agents-sdk |
| CrewAI | https://nexaitrace.com/guides/crewai |
| Azure OpenAI or the OpenAI SDK directly | https://nexaitrace.com/guides/azure-openai |
| Semantic Kernel (Python or .NET) | https://nexaitrace.com/guides/semantic-kernel |
| Anthropic SDK (Claude) | https://nexaitrace.com/guides/anthropic-claude |
| Pydantic AI | https://nexaitrace.com/guides/pydantic-ai |
| LlamaIndex | https://nexaitrace.com/guides/llamaindex |
| Vercel AI SDK (Node) | https://nexaitrace.com/guides/vercel-ai-sdk |
| MCP servers (tool calls) | https://nexaitrace.com/guides/mcp |
| Anything else with OpenTelemetry | https://nexaitrace.com/docs/frameworks |

Two shortcuts when the user doesn't want code changes:
- **Python app, no code changes:** download the launcher from their NexAITrace and run the app through it:
  `curl -fsSO http://localhost:8000/download/nexaitrace_run.py` then
  `python nexaitrace_run.py --service <app-name> -- python app.py` (needs `pip install opentelemetry-distro
  opentelemetry-exporter-otlp` and `opentelemetry-bootstrap -a install`).
- **Only model calls:** change the model client's base URL to the gateway, see https://nexaitrace.com/docs/gateway

Put `NEXAITRACE_ENDPOINT`, the key and the `OTEL_*` variables in the app's environment (its `.env` or settings), not in
source code.

## 5. Check it works
```bash
curl -fsSO http://localhost:8000/download/nexaitrace_run.py
NEXAITRACE_ENDPOINT=http://localhost:8000 NEXAITRACE_KEY=<the key from step 2> python nexaitrace_run.py --check
```
Expect `OK: NexAITrace accepted a test span`. Then run the app once (or ask the user to) and tell the user to sign in
at http://localhost:8000 with the email and password from step 2: the run is under **Traces** within seconds.

## Good to know
- Prompts and answers are **not stored** by default (only timings, errors, models, tokens, cost). Leave that as it is
  unless the user asks; when kept, personal data is masked first.
- Without a licence key it runs as the free Community edition (1 project, 3 people, 14 days). A free 30-day Enterprise trial
  key: https://app.nexaitrace.com. It goes in `.env` as `NEXAITRACE_LICENCE_KEY=` (then `docker compose up -d`).
- This set-up is for a laptop or one VM. For production (managed PostgreSQL, HTTPS, Kubernetes, Azure, AWS, Google
  Cloud): https://nexaitrace.com/docs/deploy
- NexAITrace sends nothing to its vendor: no telemetry, and licence keys are checked offline.
