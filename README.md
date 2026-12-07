# NexAITrace documentation

**NexAITrace is self-hosted monitoring for AI agents and LLM apps, built on OpenTelemetry.** It shows every agent run
step by step (model calls, tool calls, errors, tokens, cost), flags silent failures (answers cut off at the token
limit, loops, answers given after a tool failed), groups failures into issues and sends alerts by email, Slack or
Microsoft Teams. It runs as **one container plus PostgreSQL in your own cloud**; nothing is sent to the vendor.

This repository is the documentation, install files and deployment templates for NexAITrace, mirrored from
[nexaitrace.com](https://nexaitrace.com) so you (and your AI coding agent) can read them even where that site is
blocked. The NexAITrace software itself is proprietary and ships as a container image:
`ghcr.io/nexaitrace/nexaitrace` (amd64, arm64).

Made by NexSevai Technologies, Tamil Nadu, India. Beta, version 0.2.

## Quick start (about ten minutes, needs Docker with Compose)

```bash
mkdir nexaitrace && cd nexaitrace
curl -fsSO https://raw.githubusercontent.com/nexaitrace/docs/main/install/docker-compose.yml
curl -fsS -o .env https://raw.githubusercontent.com/nexaitrace/docs/main/install/env.example
# edit .env: NEXAITRACE_SECRET_KEY, POSTGRES_PASSWORD, NEXAITRACE_ADMIN_EMAIL, NEXAITRACE_ADMIN_PASSWORD
docker compose up -d
# open http://localhost:8000 and sign in with the admin email and password
```

Full steps: [docs/quick-start.md](docs/quick-start.md).

**Using an AI coding agent?** Ask it: *"Install NexAITrace and connect this app, following
https://github.com/nexaitrace/docs/blob/main/install/AGENTS.md"*. Those instructions download the files from this
repository, so they work without access to nexaitrace.com.

## Connect your agent

NexAITrace accepts OpenTelemetry over OTLP/HTTP (GenAI semantic conventions, OpenInference, OpenLLMetry):

```bash
OTEL_SERVICE_NAME=my-agent
OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
OTEL_EXPORTER_OTLP_ENDPOINT=https://<your-nexaitrace-host>
OTEL_EXPORTER_OTLP_HEADERS=Authorization=Bearer%20nxt_xxxxxxxx   # the project's ingestion key
```

Python shortcut: `pip install nexaitrace`, then `nexaitrace.init(service_name="my-agent")` (reads
`NEXAITRACE_ENDPOINT` and `NEXAITRACE_KEY`): [nexaitrace-python](https://github.com/nexaitrace/nexaitrace-python).
Claude Code users can add the [NexAITrace skill and plugin](https://github.com/nexaitrace/skills).

Or without OpenTelemetry: point your model client's base URL at the [LLM gateway](docs/gateway.md), or put the
[MCP proxy](docs/mcp.md) in front of your MCP servers.

Checked with LangChain/LangGraph, OpenAI SDK and Agents SDK, Azure OpenAI, Anthropic SDK, LlamaIndex, CrewAI,
Pydantic AI, Semantic Kernel (Python, .NET), AutoGen and the Vercel AI SDK: see [docs/frameworks.md](docs/frameworks.md)
and the [guides](guides/README.md). Runnable examples: [github.com/nexaitrace/examples](https://github.com/nexaitrace/examples).

## Documentation

| Topic | Page |
|---|---|
| Overview | [docs/overview.md](docs/overview.md) |
| Quick start (Docker Compose) | [docs/quick-start.md](docs/quick-start.md) |
| Deploy to Azure, Google Cloud, AWS or Kubernetes (Terraform, Helm) | [deploy/](deploy/README.md) |
| Frameworks checked, and known gaps | [docs/frameworks.md](docs/frameworks.md) |
| Set-up guides per framework | [guides/](guides/README.md) |
| LLM gateway (change one base URL; budgets) | [docs/gateway.md](docs/gateway.md) |
| MCP tool calls | [docs/mcp.md](docs/mcp.md) |
| Alerts | [docs/alerts.md](docs/alerts.md) |
| Privacy and data (masking of Aadhaar, PAN, phone, email) | [docs/privacy.md](docs/privacy.md) |
| Security overview (also as [PDF](docs/nexaitrace-security-overview.pdf)) | [docs/security.md](docs/security.md) |
| India's DPDP Act | [docs/dpdp-act.md](docs/dpdp-act.md) |
| Benchmarks and method | [docs/benchmarks.md](docs/benchmarks.md) |
| Editions, licence keys and pricing | [docs/editions.md](docs/editions.md), [docs/pricing.md](docs/pricing.md) |
| Compared with Langfuse, LangSmith and Arize Phoenix | [docs/compare.md](docs/compare.md) |
| FAQ | [docs/faq.md](docs/faq.md) |
| Free AI Agent Health Check | [docs/health-check.md](docs/health-check.md) |
| About | [docs/about.md](docs/about.md) |
| Free tools: tool schema converter (OpenAI, Anthropic, Gemini, MCP) and agent trace checker, runnable with Node | [tools/](tools/README.md) |
| Summary for AI assistants | [llms.txt](llms.txt) |

## Editions

| | Community | Enterprise |
|---|---|---|
| Price | Free | ₹2,999 a year per company, free for the first 30 days |
| Projects / people | 1 / 3 | Unlimited |
| Data kept | Up to 14 days | As long as you choose |
| Monitoring features | All | All |

No per-seat or usage fees. Free 30-day Enterprise trial key: sign in at
[app.nexaitrace.com](https://app.nexaitrace.com/signin) ("Get my trial key"), or email hello@nexsevai.com.

## Contact

hello@nexsevai.com · WhatsApp +91 70106 03508 · [LinkedIn](https://www.linkedin.com/company/144110443/) ·
[nexaitrace.com](https://nexaitrace.com)

Found something wrong or unclear in these docs? Open an issue here.

The install files in `install/`, the templates in `deploy/` and the tools in `tools/` may be copied, changed and
used freely. The documentation text is © NexSevai Technologies.
