[Guides](https://github.com/nexaitrace/docs/blob/main/guides/README.md) › LangChain / LangGraph

# Monitor LangChain and LangGraph agents with OpenTelemetry

LangGraph agents fail in ways a 200 response hides: a tool throws, the graph loops, the answer is cut off. With one instrumentor, every request becomes a run in NexAITrace that you can read step by step.

You need a running NexAITrace (the [quick start](https://github.com/nexaitrace/docs/blob/main/docs/quick-start.md) takes about ten minutes) and a project key (`nxt_...`).

## 1. Install the instrumentor

OpenLLMetry's LangChain instrumentor (checked with version 0.63) and the OpenTelemetry exporter:

```bash
pip install opentelemetry-sdk opentelemetry-exporter-otlp-proto-http \
            opentelemetry-instrumentation-langchain
```

## 2. Turn it on at start-up

Before your graph is built:

```python
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter

provider = TracerProvider()                      # reads OTEL_SERVICE_NAME and OTEL_RESOURCE_ATTRIBUTES
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))   # reads OTEL_EXPORTER_OTLP_*
trace.set_tracer_provider(provider)

from opentelemetry.instrumentation.langchain import LangchainInstrumentor
LangchainInstrumentor().instrument()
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

- OpenInference's instrumentor (`openinference-instrumentation-langchain`) works too. It marks LangGraph steps as chains; a failed graph directly under the web request still fails the run, even when the endpoint answered 200.
- LangGraph's `ToolNode` re-raises tool exceptions, so the run fails and shows the tool's error. With `handle_tool_errors=True` the error goes back to the model instead.

Runnable example (works without a model API key): [python/langgraph_agent.py](https://github.com/nexaitrace/examples/blob/main/python/langgraph_agent.py) in [nexaitrace/examples](https://github.com/nexaitrace/examples).

Checked with a sample agent for each framework; the details, versions and known gaps are in the [framework notes](https://github.com/nexaitrace/docs/blob/main/docs/frameworks.md).

---
Also on the web: https://nexaitrace.com/guides/langgraph
