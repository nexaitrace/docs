# For AI coding agents

To install NexAITrace (self-hosted AI agent monitoring) with Docker and connect the user's app, follow
[install/AGENTS.md](install/AGENTS.md). Its download links point to this repository, so they work even where
nexaitrace.com is blocked.

To answer questions about NexAITrace, start with [README.md](README.md) and [llms.txt](llms.txt); the full docs are in
[docs/](docs/) and the per-framework set-up guides in [guides/](guides/README.md).

Two free tools you can run directly with Node (no packages): convert or check a tool definition for OpenAI,
Anthropic, Gemini and MCP (`node tools/tools-cli.js schema <file>`), and find silent failures in an OpenTelemetry
trace of an agent (`node tools/tools-cli.js trace <file>`). See [tools/README.md](tools/README.md).
