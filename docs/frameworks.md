# Connecting AI agent frameworks to NexAITrace

NexAITrace reads standard OpenTelemetry traces, so any framework that emits them can be connected. This page lists
the frameworks we have checked, how to instrument each one, what NexAITrace then shows, and the gaps we know of.

**How this was checked (2026-11-20).** For each framework, `scripts/frameworks/` builds a small agent with one tool
(`get_weather`) and instruments it the way that framework's users normally do. A local fake model server stands in
for OpenAI / Azure OpenAI / Anthropic (no real model, no API key, fixed token counts). Each sample sends two
requests: a **healthy** one (model → tool → model → answer) and a **failing** one (the tool throws). The spans go
to the live NexAITrace with each language's standard OTLP/HTTP exporter, and the read API (`/api/v1/runs`,
`/api/v1/issues`) is asked what NexAITrace understood.

## Summary

✅ works · ⚠ works with the setting in the notes · ❌ gap (see notes) · "live" = observed through the read API of the
deployed NexAITrace on 2026-11-20; "0.2.2" = fixed after that check, in NexAITrace 0.2.2 and later.

| Framework (version tested) | Language | Instrumentation | Runs, failures | Model, tokens, cost | Tools, tool errors | Notes |
|---|---|---|---|---|---|---|
| LangChain 1.5 / LangGraph 1.2 | Python | OpenLLMetry 0.63 (`opentelemetry-instrumentation-langchain`) | ✅ live | ✅ live | ✅ live | |
| LangChain 1.5 / LangGraph 1.2 | Python | OpenInference 0.1.88 (`openinference-instrumentation-langchain`) | ✅ live; inside a web request ✅ 0.2.2 | ✅ live | ✅ live | Error message was the whole traceback: fixed in 0.2.2 |
| OpenAI Agents SDK 0.25 | Python | OpenInference 2.8 (`openinference-instrumentation-openai-agents`) | ✅ live | ✅ live | ✅ live | Provider shown from 0.2.2 |
| OpenAI SDK 3.57 (plain) | Python | `opentelemetry-instrumentation-openai-v2` 2.4b0 + 2 app spans | ✅ live | ✅ live | ✅ live | Add the app spans, see notes |
| Azure OpenAI (OpenAI SDK `AzureOpenAI`) | Python | same | ✅ live | ✅ live | ✅ live | Provider is reported as `openai` |
| Semantic Kernel 1.47 | Python | built-in GenAI diagnostics | ✅ live | ✅ live | ✅ live | Tool errors go back to the model: flagged as silent failure ✅; cut-off answers from 0.2.2 |
| Semantic Kernel 1.82 | .NET | built-in GenAI diagnostics | ✅ live | ✅ live | ✅ live | As Python; built for net7.0 |
| Pydantic AI 2.71 | Python | built-in (`Agent.instrument_all()`) | ✅ live | ✅ live | ✅ live | Tool error message from 0.2.2 |
| LlamaIndex 0.14 (FunctionAgent) | Python | OpenInference 4.7 (`openinference-instrumentation-llama-index`) | ✅ live | ⚠ `include_usage` | ✅ live | Without `include_usage`: no model calls, tokens or cost |
| CrewAI 1.15 | Python | OpenInference (`-crewai` 1.1 + `-openai` 0.1) | ✅ live | ✅ live | ✅ live | Own environment; switch off CrewAI's telemetry |
| AutoGen AgentChat 0.7.5 | Python | built-in spans + `opentelemetry-instrumentation-openai-v2` | ✅ 0.2.2 (before: an extra run per agent created) | ✅ live | ✅ live | `create_agent` traces are not runs from 0.2.2 |
| Anthropic SDK 2.11 | Python | **SDK's built-in OpenTelemetry** + 2 app spans | ✅ live | ✅ live | ✅ live | Recommended for Anthropic |
| Anthropic SDK 2.11 | Python | OpenInference 3.3 (`openinference-instrumentation-anthropic`) | ✅ live | ✅ live | ✅ live | |
| Anthropic SDK 2.11 | Python | OpenLLMetry 0.63 (`opentelemetry-instrumentation-anthropic`) | ✅ live | ✅ 0.2.2 (before: counted twice) | ✅ live | Simpler: one instrumentation, see notes |
| Vercel AI SDK 7.0 | Node | `@ai-sdk/otel` `OpenTelemetry()` | ✅ live | ✅ live | ✅ live | Tool errors go back to the model: flagged ✅ |
| Vercel AI SDK 7.0, `ai.*` spans | Node | `@ai-sdk/otel` `LegacyOpenTelemetry()` (the span format of AI SDK 4–6; those versions themselves not run) | ✅ live | ✅ live | ✅ 0.2.2 | Tools recognised from 0.2.2 |
| OpenAI Agents SDK for JS 0.22 | Node | OpenInference 0.4 (`@arizeai/openinference-instrumentation-openai-agents`) | ❌ failed runs missing | ✅ live (healthy run) | ✅ live (healthy run) | SDK bug: see notes for the workaround |

Not checked: AG2 (the AutoGen fork), Microsoft Agent Framework, Google ADK, Bedrock Agents/AgentCore, Spring AI,
LangChain.js. If you use one, send us a trace.

## Every framework: connecting the exporter

All frameworks below export with the standard OpenTelemetry OTLP/HTTP exporter. Point it at NexAITrace with the
usual environment variables (the `%20` is an encoded space and is required):

```bash
OTEL_SERVICE_NAME=my-agent
OTEL_RESOURCE_ATTRIBUTES=deployment.environment.name=dev,service.version=1.4.2
OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
OTEL_EXPORTER_OTLP_ENDPOINT=https://<nexaitrace-host>
OTEL_EXPORTER_OTLP_HEADERS=Authorization=Bearer%20nxt_xxxxxxxx
```

- OTLP over **HTTP** only (protobuf or JSON); gRPC is not accepted.
- Behind a proxy that inspects TLS, give the runtime your company's CA bundle: `OTEL_EXPORTER_OTLP_CERTIFICATE` or
  `REQUESTS_CA_BUNDLE` (Python), `NODE_EXTRA_CA_CERTS` (Node). .NET uses the Windows certificate store.
- Set `service.version` to your release so NexAITrace can compare releases.
- Leave prompt and answer recording **off** unless you need it (it is the default for every instrumentation below
  except where noted); NexAITrace removes content on arrival unless the project allows it.

### If you write the agent loop yourself (plain OpenAI / Azure OpenAI / Anthropic SDK)

Instrumentors for model SDKs record **model calls only**. Without a span around the request, every model call is
its own trace, so NexAITrace shows each model call as a separate run and never sees your tools or their failures
(the reference sample `openai-bare` shows exactly that: 3 runs for 2 requests, and the failure invisible). Add two
spans with the GenAI conventions:

```python
from opentelemetry import trace
tracer = trace.get_tracer("my-app")

with tracer.start_as_current_span("invoke_agent my-agent", attributes={
        "gen_ai.operation.name": "invoke_agent", "gen_ai.agent.name": "my-agent",
        "nexaitrace.request_id": request_id}):          # optional: search by your request ID, link feedback
    ...  # model calls (recorded by the instrumentor)
    with tracer.start_as_current_span(f"execute_tool {name}", attributes={
            "gen_ai.operation.name": "execute_tool", "gen_ai.tool.name": name}):
        result = run_tool(...)   # an exception here marks the tool and the run as failed
```

If your web framework is instrumented too (FastAPI, ASP.NET), keep the `invoke_agent` span: NexAITrace uses it to
tell that the request failed even when the HTTP response was 200 (streaming endpoints).

## Setup notes per framework

### LangChain / LangGraph (Python)

- **Recommended: OpenLLMetry** (`opentelemetry-instrumentation-langchain`, or `Traceloop.init()` from `traceloop-sdk`):
  `LangchainInstrumentor().instrument()`. Version 0.63 emits the GenAI conventions (`invoke_agent`,
  `execute_tool`, `chat`); everything maps. Older OpenLLMetry versions (before the GenAI conventions) were not
  tested.
- **OpenInference** (`openinference-instrumentation-langchain`): `LangChainInstrumentor().instrument()`. Models,
  tokens, cost, tools and failures map. Two things to know:
  - Its error message is the exception plus the whole Python traceback (with local file paths). NexAITrace 0.2.2
    and later keep only the message (the traceback stays in the span's exception event).
  - It marks LangGraph steps as `CHAIN`, never as an agent. Since 0.2.2 a failed chain directly under the root
    (for example the graph inside an instrumented web request that answered 200) fails the run; failed chains deeper
    down do not, because agents often recover from those. An `invoke_agent` span around the call still gives the
    clearest runs.
- LangGraph's `ToolNode` (used by `create_agent`) re-raises tool exceptions, so the run fails (checked). With
  `handle_tool_errors=True` the error goes back to the model instead; NexAITrace should then flag the run "answered
  after its last tool failed" when the tool span is marked failed (not checked).

### OpenAI Agents SDK (Python)

```python
from openinference.instrumentation.openai_agents import OpenAIAgentsInstrumentor
OpenAIAgentsInstrumentor().instrument()   # replaces the SDK's own exporter: nothing is sent to OpenAI's dashboard
```

The SDK's built-in tracing goes to OpenAI, not to OpenTelemetry; the instrumentor converts it. By default a tool
exception is given to the model as text and the agent answers: NexAITrace flags such runs "answered after its last
tool failed" (checked). With `failure_error_function=None` the run fails and shows the tool's error. The provider
(`llm.system`) is shown from 0.2.2.

### OpenAI / Azure OpenAI SDK (Python)

`pip install opentelemetry-instrumentation-openai-v2`, then `OpenAIInstrumentor().instrument()`, plus the two app
spans above. Works for `OpenAI` and `AzureOpenAI` clients; the instrumentor reports Azure calls with provider
`openai`. Pin `opentelemetry-util-genai==1.1b0` with `opentelemetry-instrumentation-openai-v2==2.4b0` (2.4b0 fails
to import with util-genai 1.2b0+). When you stream, pass `stream_options={"include_usage": True}`: the OpenAI API
sends token counts in a stream only when asked (see LlamaIndex below for what happens without them).

### Semantic Kernel (Python and .NET)

Turn on the built-in GenAI diagnostics (without the `...Sensitive` variant, which records prompts):

- Python: `SEMANTICKERNEL_EXPERIMENTAL_GENAI_ENABLE_OTEL_DIAGNOSTICS=true` (set before `semantic_kernel` is imported).
- .NET: `AppContext.SetSwitch("Microsoft.SemanticKernel.Experimental.GenAI.EnableOTelDiagnostics", true);` and
  `.AddSource("Microsoft.SemanticKernel*")` on the tracer provider, plus the OTLP exporter with
  `Protocol = OtlpExportProtocol.HttpProtobuf`.

Agents (`ChatCompletionAgent`) record `invoke_agent`, model calls (`chat`) and functions (`execute_tool`). When a
function throws, Semantic Kernel gives the model the error text and the agent answers; NexAITrace flags the run
"answered after its last tool failed" (checked in Python and .NET). Python tool names are `<Plugin>-<function>`.
Semantic Kernel records the finish reason as `gen_ai.response.finish_reason` (`FinishReason.LENGTH` in Python,
`["Length"]` in .NET); NexAITrace 0.2.2 and later read it, so answers cut off at the output limit are
flagged. The .NET sample builds for net7.0 through Semantic Kernel's netstandard2.0 build; net8.0 is the supported
target.

### Pydantic AI (Python)

`Agent.instrument_all()` (or `instrument=True` per agent) with your OpenTelemetry set-up; no Logfire account is
needed. Everything maps. A tool's error message is read from the span's exception event (0.2.2 and later;
Pydantic AI leaves the status description empty). An ordinary exception in a tool fails the run; `ModelRetry`
goes back to the model.

### LlamaIndex (Python)

`LlamaIndexInstrumentor().instrument()` from `openinference-instrumentation-llama-index`. The agent workflow
(`FunctionAgent`) streams its model calls, and OpenAI sends token counts in a stream only when asked, so set:

```python
OpenAI(model="gpt-4o-mini", additional_kwargs={"stream_options": {"include_usage": True}})
```

Without it NexAITrace sees no model calls, tokens or cost for the run (checked). LlamaIndex gives tool exceptions
to the model as text; NexAITrace flags those runs "answered after its last tool failed". Like OpenInference for
LangChain, the workflow is a `CHAIN`; since 0.2.2 a failed workflow directly under the root fails the run, also inside a
web request that answered 200.

### CrewAI (Python)

Instrument CrewAI and the model client: `CrewAIInstrumentor().instrument()` and
`OpenAIInstrumentor().instrument()` (`openinference-instrumentation-crewai`, `openinference-instrumentation-openai`;
CrewAI 1.x calls OpenAI models through the OpenAI SDK; other providers go through LiteLLM, for which
`openinference-instrumentation-litellm` would be the instrumentor (not checked)). Switch off CrewAI's own telemetry, which otherwise sends anonymous usage
data to CrewAI: `CREWAI_DISABLE_TELEMETRY=true`, `CREWAI_DISABLE_TRACKING=true`, `CREWAI_TRACING_ENABLED=false`.
Install CrewAI in its own environment: it needs older `openai` and `pydantic` versions than the other frameworks.
Tool exceptions go back to the agent as text; NexAITrace flags those runs. Run names contain a UUID
(`Crew_<uuid>.kickoff`), so each crew run has a different name.

### AutoGen AgentChat (Python)

AutoGen 0.7 records `invoke_agent` and `execute_tool` spans itself, on the global tracer provider; its model client
does not, so add `OpenAIInstrumentor().instrument()` (`opentelemetry-instrumentation-openai-v2`). Use
`reflect_on_tool_use=True` if you want the model to answer after a tool. Tool exceptions go back to the model;
NexAITrace flags those runs. Creating an agent emits its own `create_agent` trace; before 0.2.2 NexAITrace listed
each one as an extra run with no model calls. From 0.2.2 a trace whose only AI activity is `create_agent` is not a run.

### Anthropic SDK (Python)

**`anthropic` 2.x traces itself**: as soon as OpenTelemetry is set up, every `messages.create` becomes a GenAI
`chat` span (no prompts or answers unless `ANTHROPIC_OPEN_TELEMETRY_TRACES_CONTENT_MODE=content`). So:

- Prefer the SDK's own spans; add only the two app spans above.
- **Do not add OpenLLMetry's `opentelemetry-instrumentation-anthropic` on top**: every call is then recorded twice
  (two model spans per call). NexAITrace 0.2.2 and later count a call once when both spans carry the same
  `gen_ai.response.id`, but one instrumentation is simpler: if you need OpenLLMetry's, set
  `ANTHROPIC_OPEN_TELEMETRY=false` (checked: counts are then right).
- OpenInference's `openinference-instrumentation-anthropic` did not double count in our check.

### Vercel AI SDK (Node)

AI SDK 7 moved OpenTelemetry into `@ai-sdk/otel`:

```ts
import { registerTelemetry } from 'ai';
import { OpenTelemetry } from '@ai-sdk/otel';
registerTelemetry(new OpenTelemetry());   // GenAI conventions: invoke_agent, chat, execute_tool
// optional per call: telemetry: { functionId: 'my-agent', recordInputs: false, recordOutputs: false }
```

Everything maps. Tool errors go back to the model as tool-error results; NexAITrace flags those runs. Apps on AI
SDK 4–6 (`experimental_telemetry: { isEnabled: true }`), or 7 with `LegacyOpenTelemetry()`, send `ai.*` spans:
runs, models, tokens and cost map, and tool calls (`ai.toolCall`) are recognised from NexAITrace 0.2.2. With OpenTelemetry JS 3.x, `BatchSpanProcessor` takes `{ exporter }`.

### OpenAI Agents SDK for JS (Node)

```ts
import * as agents from '@openai/agents';
import { OpenAIAgentsInstrumentation } from '@arizeai/openinference-instrumentation-openai-agents';
new OpenAIAgentsInstrumentation({ tracerProvider }).manuallyInstrument(agents);  // replaces the OpenAI exporter
```

Healthy runs map fully. **Gap in the SDK** (`@openai/agents` 0.22): when a run throws, the SDK never ends its
trace, so the run's root span is never exported and NexAITrace has **no run** for the failed request (its spans
arrive without their root). Until the SDK fixes it, create and end the trace yourself:

```ts
const t = agents.getGlobalTraceProvider().createTrace({ name: 'Agent workflow' });
try {
  result = await agents.withTrace(t, () => agents.run(agent, input));
} finally {
  await t.end();   // the failed run then appears, failed, with the tool's error
}
```

## What NexAITrace reads

Run detection, failures, tokens and cost use the attributes listed in the developer guide
(*Attributes NexAITrace reads*). Added in 0.2.2, from these checks:

| Field | Also read from | Sent by |
|---|---|---|
| Provider | `llm.system` | OpenInference (OpenAI Agents SDK, LlamaIndex, Anthropic) |
| Tool | `ai.toolCall.name` | Vercel AI SDK 4–6 / `LegacyOpenTelemetry` |
| Finish reason (cut-off answers) | `gen_ai.response.finish_reason`, `llm.finish_reason` | Semantic Kernel (Python, .NET), OpenInference |
| Error message | the span's `exception` event when the status has no description; a Python traceback appended to the status is dropped | Pydantic AI, Vercel AI SDK; OpenInference (LangChain, LlamaIndex) |

The read API's `/api/v1/runs` also returns `models` (the models each run called) from 0.2.2.

## Known gaps in NexAITrace

Fixed in 0.2.2 (found by these checks): failures of a `chain` or `workflow` step directly under the root (OpenInference
LangGraph and LlamaIndex inside a web request), AutoGen `create_agent` traces listed as runs, and the same model call
recorded twice (now counted once per `gen_ai.response.id`). Still open:

1. **Model calls without token counts are not counted** as model calls (and their model is not listed), e.g.
   streaming without `include_usage`. Counting spans by operation instead would double count frameworks that
   emit a preparation span with the same kind (LlamaIndex's `_prepare_chat_with_tools`), so the fix is on the
   app side for now.

The results below are from the check on 2026-11-20, before those fixes were deployed.

## Results of the run on 2026-11-20

`run_all.py` against the live NexAITrace (self-test project), run `20261120-105036`; each cell is `live/local`
(*live*: the deployed NexAITrace through the read API; *local*: this branch's ingestion on the same spans).
`?` = not shown by the read API (model names) or a local-only check (`in web app`: would the failure still be
seen behind a web request that answered 200); `gap` = the framework's own bug (Agents SDK for JS); `*` = reference
set-up we advise against. Frameworks that hand tool errors to the model pass "failure seen" when the run is
flagged "answered after its last tool failed"; their "error msg" is `?`.

```
sample                    runs        ok run      failure see error msg   in web app  model calls tokens      cost        tool        tool error  model name  tool name   no false fl
langchain-openinference   ok/ok       ok/ok       ok/ok       ok/ok       ?/FAIL      ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
langchain-openllmetry     ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
langchain-NexAITrace        ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
openai-agents             ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
openai                    ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
azure-openai              ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
openai-bare *             FAIL/FAIL   FAIL/FAIL   FAIL/FAIL   FAIL/FAIL   ?/FAIL      FAIL/FAIL   FAIL/FAIL   FAIL/FAIL   FAIL/FAIL   FAIL/FAIL   ?/?         FAIL/FAIL   FAIL/FAIL
semantic-kernel           ok/ok       ok/ok       ok/ok       ?/?         ?/?         ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
pydantic-ai               ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
llamaindex                ok/ok       ok/ok       ok/ok       ?/?         ?/?         ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
crewai                    ok/ok       ok/ok       ok/ok       ?/?         ?/?         ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
autogen                   FAIL/FAIL   ok/ok       ok/ok       ?/?         ?/?         ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
anthropic-native          ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
anthropic-openinference   ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
anthropic-openllmetry *   ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        FAIL/FAIL   FAIL/FAIL   ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
node-vercel-ai            ok/ok       ok/ok       ok/ok       ?/?         ?/?         ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
node-vercel-ai-legacy     ok/ok       ok/ok       FAIL/ok     ?/?         ?/?         ok/ok       ok/ok       ok/ok       FAIL/ok     FAIL/ok     ?/ok        FAIL/ok     ok/ok
node-openai-agents        gap/gap     ok/ok       gap/gap     gap/gap     ?/ok        gap/gap     gap/gap     ok/ok       gap/gap     gap/gap     ?/ok        ok/ok       ok/ok
dotnet-semantic-kernel    ok/ok       ok/ok       ok/ok       ?/?         ?/?         ok/ok       ok/ok       ok/ok       ok/ok       ok/ok       ?/ok        ok/ok       ok/ok
```

What failed live, and why: `autogen` runs (an extra `create_agent` run, needs a run-detection change);
`node-vercel-ai-legacy` tools (fixed on this branch: `ai.toolCall.name`); `anthropic-openllmetry` calls and tokens
(double instrumentation); `openai-bare` (no app spans: each model call its own run, the failure invisible);
`node-openai-agents` failed run (SDK bug). The `langchain-openinference` error message passed the check but was the
message plus the whole traceback (`RuntimeError('weather service unavailable ...')Traceback (most recent call
last): ...`), as were its Issues; Pydantic AI's tool Issue had an empty message. Both are fixed on this branch.

