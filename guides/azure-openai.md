[Guides](https://github.com/nexaitrace/docs/blob/main/guides/README.md) › Azure OpenAI

# Monitor Azure OpenAI apps and agents, self-hosted

Two ways in. The gateway needs no SDK: point the client at NexAITrace and every call is recorded. OpenTelemetry gives you the whole run, tools included.

You need a running NexAITrace (the [quick start](https://github.com/nexaitrace/docs/blob/main/docs/quick-start.md) takes about ten minutes) and a project key (`nxt_...`).

## 1. Option 1: the gateway (change one base URL)

Your NexAITrace admin adds your Azure resource once, e.g. `NEXAITRACE_GATEWAY_UPSTREAMS={"azure": "https://my-resource.openai.azure.com"}`. Then:

```python
from openai import OpenAI

client = OpenAI(
    base_url="https://<your-nexaitrace-host>/gateway/azure/openai/v1",
    api_key=AZURE_OPENAI_KEY,              # passes through, never stored
    default_headers={"x-nexaitrace-key": "nxt_...", "x-nexaitrace-service": "support-bot"})
```

## 2. Option 2: OpenTelemetry

Install the OpenAI instrumentor (it covers `AzureOpenAI` clients too). Pin the util package as shown: version 2.4b0 fails to import with newer ones.

```bash
pip install opentelemetry-sdk opentelemetry-exporter-otlp-proto-http \
            opentelemetry-instrumentation-openai-v2==2.4b0 opentelemetry-util-genai==1.1b0
```

## 3. Add two spans around each request

Instrumentors see model calls only. Without a span around the request, each model call shows as its own run and tool failures are invisible:

```python
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter

provider = TracerProvider()                      # reads OTEL_SERVICE_NAME and OTEL_RESOURCE_ATTRIBUTES
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))   # reads OTEL_EXPORTER_OTLP_*
trace.set_tracer_provider(provider)

from opentelemetry.instrumentation.openai_v2 import OpenAIInstrumentor
OpenAIInstrumentor().instrument()

from opentelemetry import trace
tracer = trace.get_tracer("my-app")

with tracer.start_as_current_span("invoke_agent support-bot", attributes={
        "gen_ai.operation.name": "invoke_agent", "gen_ai.agent.name": "support-bot"}):
    ...  # your model calls (recorded by the instrumentor)
    with tracer.start_as_current_span(f"execute_tool {name}", attributes={
            "gen_ai.operation.name": "execute_tool", "gen_ai.tool.name": name}):
        result = run_tool(name, args)   # an exception here marks the tool and the run as failed
```

## 4. Point the exporter at NexAITrace (OpenTelemetry option)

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

- The gateway adds about 8 ms at the median ([benchmarks](https://github.com/nexaitrace/docs/blob/main/docs/benchmarks.md)) and is fail-open: recording happens after the answer is sent.
- The gateway can also stop calls when a project, agent or user goes over its monthly budget.
- When you stream, pass `stream_options={"include_usage": True}`, or the API sends no token counts.
- Running NexAITrace itself on Azure: a Terraform template for Container Apps and Azure Database for PostgreSQL is in the [deploy guide](https://github.com/nexaitrace/docs/blob/main/deploy/README.md).

Runnable example: [python/gateway_openai.py](https://github.com/nexaitrace/examples/blob/main/python/gateway_openai.py) in [nexaitrace/examples](https://github.com/nexaitrace/examples).

Checked with a sample agent for each framework; the details, versions and known gaps are in the [framework notes](https://github.com/nexaitrace/docs/blob/main/docs/frameworks.md).

---
Also on the web: https://nexaitrace.com/guides/azure-openai
