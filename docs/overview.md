# NexAITrace documentation

NexAITrace is self-hosted monitoring for AI agents and LLM apps. It runs as one container plus PostgreSQL in your
own cloud and shows every run of your agents step by step: model calls, tool calls, errors, time, tokens, cost,
silent failures and user feedback.

## Start here

- [Quick start](https://github.com/nexaitrace/docs/blob/main/docs/quick-start.md): run NexAITrace and see your first trace.
- [Connect your framework](https://github.com/nexaitrace/docs/blob/main/docs/frameworks.md): LangChain, OpenAI, Anthropic, LlamaIndex, CrewAI, Semantic Kernel,
  Vercel AI SDK and more.

## Ways to send data, no code changes

| Way | What it sees | Guide |
|---|---|---|
| OpenTelemetry (the `nexaitrace-run` launcher or your own set-up) | everything your framework's instrumentation records: agent steps, model calls, tools | [Frameworks](https://github.com/nexaitrace/docs/blob/main/docs/frameworks.md) |
| LLM gateway: change the model client's base URL | every model call (prompt, answer, tokens, cost, errors), streaming included | [Gateway](https://github.com/nexaitrace/docs/blob/main/docs/gateway.md) |
| MCP proxy | every MCP tool call (name, arguments, result, errors) | [MCP tools](https://github.com/nexaitrace/docs/blob/main/docs/mcp.md) |

All three join into one trace when trace context is present.

## Running it

- [Deploy](https://github.com/nexaitrace/docs/blob/main/deploy/README.md): Docker Compose, Azure, Google Cloud, AWS.
- [Alerts](https://github.com/nexaitrace/docs/blob/main/docs/alerts.md): email, Microsoft Teams, Slack, webhooks.
- [Privacy](https://github.com/nexaitrace/docs/blob/main/docs/privacy.md): what is kept, masking (Aadhaar, PAN, phone, email, cards, secrets), retention.
- [Editions and licence keys](https://github.com/nexaitrace/docs/blob/main/docs/editions.md).
- [Benchmarks](https://github.com/nexaitrace/docs/blob/main/docs/benchmarks.md): measured numbers and how we measured them.
