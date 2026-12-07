# MCP tool tracing

Every MCP tool call becomes an `execute_tool` step in the agent's run: tool name, arguments, result, time and
errors. Neither the agent nor the MCP server changes. Trace context travels in MCP's `params._meta.traceparent`, so
tool calls join the agent's own trace.

## Servers the agent starts itself (stdio)

Download the proxy from your NexAITrace (Python 3.9+, standard library only):

```bash
curl -O https://<nexaitrace-host>/download/nexaitrace_mcp.py
```

In the agent's MCP configuration, run the server through it: the proxy, then `--`, then the server's original
command.

```json
{"mcpServers": {"files": {
    "command": "python",
    "args": ["nexaitrace_mcp.py", "--", "npx", "-y", "@modelcontextprotocol/server-filesystem", "/data"],
    "env": {"NEXAITRACE_ENDPOINT": "https://<nexaitrace-host>", "NEXAITRACE_KEY": "nxt_...",
            "NEXAITRACE_SERVICE": "files-mcp"}}}}
```

Spans are sent in the background in small batches. If NexAITrace can't be reached the tools keep working; only the
spans are lost.

## Servers reached over HTTP (Streamable HTTP)

The operator names them in NexAITrace's settings, for example
`NEXAITRACE_MCP_UPSTREAMS={"crm": "https://crm-mcp.internal/mcp"}`.

The agent then connects to `https://<nexaitrace-host>/mcp/crm` instead of the server's own address, with the
`x-nexaitrace-key` header (and optionally `x-nexaitrace-service`). Session headers, streamed answers and the
server's own sign-in pass through.

## What is recorded

| Field | From |
|---|---|
| Tool name | `params.name` of the `tools/call` request |
| Arguments | `params.arguments` (kept or removed by the project's [privacy policy](https://github.com/nexaitrace/docs/blob/main/docs/privacy.md)) |
| Result | the text content of the result (same policy) |
| Failed | a JSON-RPC error, or a result with `isError: true` |
| Server | the name the server gave in its `initialize` answer |
