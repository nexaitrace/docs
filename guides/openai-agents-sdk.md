[Guides](https://github.com/nexaitrace/docs/blob/main/guides/README.md) › OpenAI Agents SDK

# Monitor OpenAI Agents SDK agents in your own cloud

The Agents SDK's built-in tracing goes to OpenAI. The OpenInference instrumentor converts it to OpenTelemetry, so the traces go to NexAITrace in your own cloud instead.

You need a running NexAITrace (the [quick start](https://github.com/nexaitrace/docs/blob/main/docs/quick-start.md) takes about ten minutes) and a project key (`nxt_...`).

## 1. Install

```bash
pip install opentelemetry-sdk opentelemetry-exporter-otlp-proto-http \
            openinference-instrumentation-openai-agents
```

## 2. Turn it on at start-up

```python
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter

provider = TracerProvider()                      # reads OTEL_SERVICE_NAME and OTEL_RESOURCE_ATTRIBUTES
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))   # reads OTEL_EXPORTER_OTLP_*
trace.set_tracer_provider(provider)

from openinference.instrumentation.openai_agents import OpenAIAgentsInstrumentor
OpenAIAgentsInstrumentor().instrument()   # replaces the SDK's own exporter
```

## 3. Point the exporter at NexAITrace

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

- By default a tool exception is given to the model as text and the agent still answers. NexAITrace flags those runs as **answered after its last tool failed**, a silent failure. With `failure_error_function=None` the run fails instead and shows the tool's error.
- Using the JavaScript SDK? It works for healthy runs; for failed runs there is a workaround in the [framework notes](https://github.com/nexaitrace/docs/blob/main/docs/frameworks.md).

Runnable example (works without a model API key): [python/openai_agents_sdk.py](https://github.com/nexaitrace/examples/blob/main/python/openai_agents_sdk.py) in [nexaitrace/examples](https://github.com/nexaitrace/examples).

Checked with a sample agent for each framework; the details, versions and known gaps are in the [framework notes](https://github.com/nexaitrace/docs/blob/main/docs/frameworks.md).

---
Also on the web: https://nexaitrace.com/guides/openai-agents-sdk
