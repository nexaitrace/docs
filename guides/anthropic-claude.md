[Guides](https://github.com/nexaitrace/docs/blob/main/guides/README.md) › Claude (Anthropic SDK)

# Monitor Claude agents built with the Anthropic SDK

The Anthropic Python SDK records its own OpenTelemetry spans. Add two spans of your own around each request and you see the whole run, tools included. Or change one base URL and use the gateway.

You need a running NexAITrace (the [quick start](https://github.com/nexaitrace/docs/blob/main/docs/quick-start.md) takes about ten minutes) and a project key (`nxt_...`).

## 1. Option 1: OpenTelemetry

Set up OpenTelemetry; every `messages.create` then becomes a model span (no prompts or answers unless you ask for them). Add the request and tool spans:

```python
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter

provider = TracerProvider()                      # reads OTEL_SERVICE_NAME and OTEL_RESOURCE_ATTRIBUTES
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))   # reads OTEL_EXPORTER_OTLP_*
trace.set_tracer_provider(provider)

from opentelemetry import trace
tracer = trace.get_tracer("my-app")

with tracer.start_as_current_span("invoke_agent support-bot", attributes={
        "gen_ai.operation.name": "invoke_agent", "gen_ai.agent.name": "support-bot"}):
    ...  # your model calls (recorded by the instrumentor)
    with tracer.start_as_current_span(f"execute_tool {name}", attributes={
            "gen_ai.operation.name": "execute_tool", "gen_ai.tool.name": name}):
        result = run_tool(name, args)   # an exception here marks the tool and the run as failed
```

## 2. Option 2: the gateway (change one base URL)

```python
from anthropic import Anthropic

claude = Anthropic(
    base_url="https://<your-nexaitrace-host>/gateway/anthropic",
    default_headers={"x-nexaitrace-key": "nxt_...", "x-nexaitrace-service": "support-bot"})
```

## 3. Point the exporter at NexAITrace (OpenTelemetry option)

The standard OpenTelemetry variables (the `%20` is an encoded space and is needed). Set `service.version` to your release so NexAITrace can compare releases.

```bash
OTEL_SERVICE_NAME=support-bot
OTEL_RESOURCE_ATTRIBUTES=deployment.environment.name=prod,service.version=1.4.2
OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
OTEL_EXPORTER_OTLP_ENDPOINT=https://<your-nexaitrace-host>
OTEL_EXPORTER_OTLP_HEADERS=Authorization=Bearer%20nxt_xxxxxxxx
```

## What you then see

- Each request as one run, step by step: model calls, tool calls, time, tokens and cost.
- Failed runs and failing tools, grouped by cause under **Issues**.
- Silent failures flagged: answers cut off, loops, empty answers, answers after a tool failed.
- Alerts by email, Slack or Microsoft Teams, each linking to the runs behind it.

## Good to know

- Use one instrumentation. OpenLLMetry's Anthropic instrumentor on top of the SDK's own spans records every call twice; NexAITrace counts such a call once, but if you need OpenLLMetry's, set `ANTHROPIC_OPEN_TELEMETRY=false`.
- OpenInference's `openinference-instrumentation-anthropic` also works and did not double count in our check.

Runnable example (works without a model API key): [python/anthropic_agent.py](https://github.com/nexaitrace/examples/blob/main/python/anthropic_agent.py) in [nexaitrace/examples](https://github.com/nexaitrace/examples).

Checked with a sample agent for each framework; the details, versions and known gaps are in the [framework notes](https://github.com/nexaitrace/docs/blob/main/docs/frameworks.md).

---
Also on the web: https://nexaitrace.com/guides/anthropic-claude
