[Guides](https://github.com/nexaitrace/docs/blob/main/guides/README.md) › Semantic Kernel

# Monitor Semantic Kernel agents (Python and .NET)

Semantic Kernel has OpenTelemetry built in. Switch it on (without the variant that records prompts) and send it to NexAITrace.

You need a running NexAITrace (the [quick start](https://github.com/nexaitrace/docs/blob/main/docs/quick-start.md) takes about ten minutes) and a project key (`nxt_...`).

## 1. Python

Set this before `semantic_kernel` is imported, plus the OpenTelemetry set-up below.

```bash
SEMANTICKERNEL_EXPERIMENTAL_GENAI_ENABLE_OTEL_DIAGNOSTICS=true
```

## 2. Python: OpenTelemetry set-up

```python
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter

provider = TracerProvider()                      # reads OTEL_SERVICE_NAME and OTEL_RESOURCE_ATTRIBUTES
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))   # reads OTEL_EXPORTER_OTLP_*
trace.set_tracer_provider(provider)
```

## 3. .NET

Turn on the switch, add Semantic Kernel's sources and the OTLP exporter over HTTP:

```csharp
AppContext.SetSwitch("Microsoft.SemanticKernel.Experimental.GenAI.EnableOTelDiagnostics", true);

using var tracerProvider = Sdk.CreateTracerProviderBuilder()
    .AddSource("Microsoft.SemanticKernel*")
    .AddOtlpExporter(o => o.Protocol = OtlpExportProtocol.HttpProtobuf)
    .Build();
```

## 4. Point the exporter at NexAITrace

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

- When a function throws, Semantic Kernel gives the model the error text and the agent still answers. NexAITrace flags those runs as **answered after its last tool failed** (checked in Python and .NET).
- Answers cut off at the output limit are flagged as silent failures.

Runnable example (works without a model API key): [python/semantic_kernel_agent.py](https://github.com/nexaitrace/examples/blob/main/python/semantic_kernel_agent.py) in [nexaitrace/examples](https://github.com/nexaitrace/examples).

Checked with a sample agent for each framework; the details, versions and known gaps are in the [framework notes](https://github.com/nexaitrace/docs/blob/main/docs/frameworks.md).

---
Also on the web: https://nexaitrace.com/guides/semantic-kernel
