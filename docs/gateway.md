# LLM gateway

Point your model client at NexAITrace instead of the provider. Every model call is recorded, with no SDK and no
other code change. Keep the provider's URL path and swap its host for `https://<nexaitrace-host>/gateway/<name>`:

| Provider | Base URL in your app |
|---|---|
| OpenAI | `https://<nexaitrace-host>/gateway/openai/v1` |
| Anthropic | `https://<nexaitrace-host>/gateway/anthropic` |
| Groq | `https://<nexaitrace-host>/gateway/groq/openai/v1` |
| Google Gemini (OpenAI-compatible API) | `https://<nexaitrace-host>/gateway/gemini/v1beta/openai` |
| Mistral | `https://<nexaitrace-host>/gateway/mistral/v1` |

Add one header with the project's key, and optionally the agent's name:

```python
from openai import OpenAI
client = OpenAI(base_url="https://nexaitrace.example.com/gateway/openai/v1",
                default_headers={"x-nexaitrace-key": "nxt_...",          # which project
                                 "x-nexaitrace-service": "support-bot"})  # which agent (optional)

from anthropic import Anthropic
claude = Anthropic(base_url="https://nexaitrace.example.com/gateway/anthropic",
                   default_headers={"x-nexaitrace-key": "nxt_..."})
```

Other providers (Azure OpenAI, Ollama, vLLM...) are added by the operator, for example
`NEXAITRACE_GATEWAY_UPSTREAMS={"azure": "https://my-resource.openai.azure.com"}`, then `/gateway/azure/openai/...`.

## What it does

- Requests and answers pass through **unchanged**, streaming (server-sent events) included.
- Your provider API key travels in the request as usual. **NexAITrace never stores or logs it.**
- Each call becomes a span: model, tokens, cost, time, finish reason, errors, and the prompt and answer, which the
  project's [privacy policy](https://github.com/nexaitrace/docs/blob/main/docs/privacy.md) removes or masks before storage.
- A `traceparent` header puts the call in your app's own trace, if it has one.
- **Fail-open:** recording happens after the answer is sent, in the background. If NexAITrace's database is down,
  your calls still go through.
- Measured added time: about 8 ms at the median ([benchmarks](https://github.com/nexaitrace/docs/blob/main/docs/benchmarks.md)).

## Budgets that stop calls

On the project's page, under **LLM gateway budget**:

- **Project budget:** a monthly amount in US dollars, and a box to stop gateway calls once it is used up.
- **Limits per agent or end user:** for an agent (the `x-nexaitrace-service` header) or a user (the
  `x-nexaitrace-user` header, or the request's own `user` field for OpenAI and `metadata.user_id` for Anthropic).
  A call over its limit is always stopped.

A stopped call gets **HTTP 429** with a clear message and never reaches the provider:

```json
{"error": {"type": "nexaitrace_budget_exceeded", "code": "budget_exceeded",
           "message": "NexAITrace stopped this call: agent support-bot has used its monthly model budget ($5.20 of $5.00)..."}}
```

Spend is checked at most once a minute, so a budget can be passed by up to a minute's calls. If the spend can't be
read, calls go through. For warnings before the stop, add a **Monthly budget** [alert](https://github.com/nexaitrace/docs/blob/main/docs/alerts.md).
