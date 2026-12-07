[Guides](https://github.com/nexaitrace/docs/blob/main/guides/README.md) › LlamaIndex

# Monitor LlamaIndex agents with OpenTelemetry

Instrument LlamaIndex with OpenInference. One setting matters: agent workflows stream, and the model API sends token counts in a stream only when asked.

You need a running NexAITrace (the [quick start](https://github.com/nexaitrace/docs/blob/main/docs/quick-start.md) takes about ten minutes) and a project key (`nxt_...`).

## 1. Install

```bash
pip install opentelemetry-sdk opentelemetry-exporter-otlp-proto-http \
            openinference-instrumentation-llama-index
```

## 2. Turn it on, and ask for token counts

```python
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter

provider = TracerProvider()                      # reads OTEL_SERVICE_NAME and OTEL_RESOURCE_ATTRIBUTES
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))   # reads OTEL_EXPORTER_OTLP_*
trace.set_tracer_provider(provider)

from openinference.instrumentation.llama_index import LlamaIndexInstrumentor
LlamaIndexInstrumentor().instrument()

from llama_index.llms.openai import OpenAI
llm = OpenAI(model="gpt-4o-mini", additional_kwargs={"stream_options": {"include_usage": True}})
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

- Without `include_usage`, NexAITrace sees no model calls, tokens or cost for the run.
- LlamaIndex gives tool exceptions to the model as text; NexAITrace flags those runs as silent failures.
- A failed workflow directly under the web request fails the run, even when the endpoint answered 200.

Runnable example (works without a model API key): [python/llamaindex_agent.py](https://github.com/nexaitrace/examples/blob/main/python/llamaindex_agent.py) in [nexaitrace/examples](https://github.com/nexaitrace/examples).

Checked with a sample agent for each framework; the details, versions and known gaps are in the [framework notes](https://github.com/nexaitrace/docs/blob/main/docs/frameworks.md).

---
Also on the web: https://nexaitrace.com/guides/llamaindex
