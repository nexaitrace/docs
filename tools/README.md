# Free tools for AI agent developers

Two small tools from NexAITrace. They run in the browser at [nexaitrace.com/tools](https://nexaitrace.com/tools/)
and, with the files in this folder, from the command line or inside your own scripts and AI coding agents. Node 16+,
no packages to install, nothing is sent anywhere.

## In your coding agent (MCP server)

Both tools are also an MCP server that Claude Code, Cursor, VS Code, Windsurf and Claude Desktop can call:

```bash
claude mcp add nexaitrace-tools -- npx -y @nexaitrace/agent-tools
```

Set-up for other agents: [github.com/nexaitrace/agent-tools](https://github.com/nexaitrace/agent-tools).

## Tool schema converter

Converts a tool (function-calling) definition between **OpenAI** (Chat Completions and Responses), **Anthropic
(Claude)**, **Google Gemini** and **MCP**, and checks it for problems each provider would reject or that make models
call the tool badly (missing descriptions, names with spaces, unsupported JSON Schema keywords, duplicate names).

```bash
node tools-cli.js schema my-tool.json            # every format, with the issues for each
node tools-cli.js schema my-tool.json --json     # machine-readable
cat my-tool.json | node tools-cli.js schema -    # from standard input
```

In your own code: `require("./schema.js").run(text)` returns `{ source, tools, results: [{ format, json, issues,
notes }] }`.

## Agent trace checker

Reads an OpenTelemetry trace of your AI agent (OTLP JSON, for example from the Collector's file exporter, or the
Python SDK's `ConsoleSpanExporter` output), splits it into runs, and flags **silent failures**: runs that reported
success but went wrong.

- Answer cut off at the output limit (finish reason `length` / `max_tokens`)
- Answered after its last tool failed
- Likely loops (the same tool many times, or very many model calls)
- Empty answers (no output tokens)
- Failures hidden inside a request that returned 200

It reads the GenAI semantic conventions and OpenInference attributes, so traces from LangGraph, the OpenAI Agents SDK,
CrewAI, LlamaIndex, Pydantic AI and Semantic Kernel work.

```bash
node tools-cli.js trace example-trace.json          # try it on the example (real LangGraph and Agents SDK spans)
node tools-cli.js trace my-trace.json --json        # machine-readable
```

In your own code: `require("./trace.js").check(text)` returns one entry per run with `status` (`ok`, `silent` or
`failed`), `flags`, `error`, model and tool call counts and tokens.

## For every run, in production

These tools check one file at a time. [NexAITrace](../README.md) does the same checks on every run as it arrives,
groups failures into issues and alerts your team, self-hosted in your own cloud.

The files in this folder may be copied, changed and used freely.
