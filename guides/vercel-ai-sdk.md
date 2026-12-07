[Guides](https://github.com/nexaitrace/docs/blob/main/guides/README.md) › Vercel AI SDK

# Monitor Vercel AI SDK agents (Node) with OpenTelemetry

AI SDK 7 moved OpenTelemetry into `@ai-sdk/otel`. Register it once and start the OpenTelemetry Node SDK with an OTLP/HTTP exporter.

You need a running NexAITrace (the [quick start](https://github.com/nexaitrace/docs/blob/main/docs/quick-start.md) takes about ten minutes) and a project key (`nxt_...`).

## 1. Install

```bash
npm install @ai-sdk/otel @opentelemetry/sdk-node @opentelemetry/exporter-trace-otlp-proto
```

## 2. Turn it on at start-up

```javascript
import { NodeSDK } from '@opentelemetry/sdk-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto';
import { registerTelemetry } from 'ai';
import { OpenTelemetry } from '@ai-sdk/otel';

new NodeSDK({ traceExporter: new OTLPTraceExporter() }).start();   // reads the OTEL_* variables
registerTelemetry(new OpenTelemetry());
// optional per call: telemetry: { functionId: 'support-bot', recordInputs: false, recordOutputs: false }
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

- Tool errors go back to the model as tool-error results; NexAITrace flags those runs as silent failures.
- Apps on AI SDK 4 to 6 (`experimental_telemetry`) work too; see the [framework notes](https://github.com/nexaitrace/docs/blob/main/docs/frameworks.md).

Checked with a sample agent for each framework; the details, versions and known gaps are in the [framework notes](https://github.com/nexaitrace/docs/blob/main/docs/frameworks.md).

---
Also on the web: https://nexaitrace.com/guides/vercel-ai-sdk
