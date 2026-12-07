[Guides](https://github.com/nexaitrace/docs/blob/main/guides/README.md) › MCP tool calls

# Monitor MCP tool calls without changing the agent or the server

NexAITrace's MCP proxy sits between the agent and the MCP server. Every `tools/call` becomes an `execute_tool` step in the agent's run. Neither side changes.

You need a running NexAITrace (the [quick start](https://github.com/nexaitrace/docs/blob/main/docs/quick-start.md) takes about ten minutes) and a project key (`nxt_...`).

## 1. Servers the agent starts itself (stdio)

Download the proxy (Python 3.9+, standard library only):

```bash
curl -O https://<your-nexaitrace-host>/download/nexaitrace_mcp.py
```

## 2. Run the server through it

In the agent's MCP configuration: the proxy, then `--`, then the server's original command.

```json
{
  "mcpServers": {
    "files": {
      "command": "python",
      "args": [
        "nexaitrace_mcp.py",
        "--",
        "npx",
        "-y",
        "@modelcontextprotocol/server-filesystem",
        "/data"
      ],
      "env": {
        "NEXAITRACE_ENDPOINT": "https://<your-nexaitrace-host>",
        "NEXAITRACE_KEY": "nxt_...",
        "NEXAITRACE_SERVICE": "files-mcp"
      }
    }
  }
}
```

## 3. Servers reached over HTTP

Your admin names the server once, e.g. `NEXAITRACE_MCP_UPSTREAMS={"crm": "https://crm-mcp.internal/mcp"}`. The agent then connects to `https://<your-nexaitrace-host>/mcp/crm` with the `x-nexaitrace-key` header.

## What you then see

- Each request as one run, step by step: model calls, tool calls, time, tokens and cost.
- Failed runs and failing tools, grouped by cause under **Issues**.
- Silent failures flagged: answers cut off, loops, empty answers, answers after a tool failed.
- Alerts by email, Slack or Microsoft Teams, each linking to the runs behind it.

## Good to know

- Trace context travels in MCP's `params._meta.traceparent`, so tool calls join the agent's own trace.
- If NexAITrace can't be reached, the tools keep working; only the spans are lost.
- Arguments and results follow the project's privacy setting: removed by default, or kept with personal data masked.

Runnable example: [mcp/README.md](https://github.com/nexaitrace/examples/blob/main/mcp/README.md) in [nexaitrace/examples](https://github.com/nexaitrace/examples).

Checked with a sample agent for each framework; the details, versions and known gaps are in the [framework notes](https://github.com/nexaitrace/docs/blob/main/docs/frameworks.md).

---
Also on the web: https://nexaitrace.com/guides/mcp
