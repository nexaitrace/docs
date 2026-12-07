# NexAITrace: frequently asked questions

Short answers about what NexAITrace does, where your data goes, what it needs and what it costs.

## What is NexAITrace?

NexAITrace is self-hosted monitoring for AI agents and LLM apps. It shows every run step by step (model calls, tool calls, errors, tokens, cost), flags silent failures, groups failures into issues and sends alerts. It runs as one container plus PostgreSQL in your own cloud and is built on OpenTelemetry. It is made by NexSevai Technologies in Tamil Nadu, India.

## Who is NexAITrace for?

Teams running AI agents in production that need to see why runs fail and what they cost, especially companies that can't send agent data to an outside service (healthcare, finance, insurance), Indian companies that need Aadhaar and PAN masking, and agencies that build agents for clients. It is not an agent builder, a model provider or a hosted service. [About NexAITrace](https://github.com/nexaitrace/docs/blob/main/docs/about.md).

## Why isn't normal monitoring (APM) enough for AI agents?

APM tools see HTTP errors and response times. An AI agent can return HTTP 200 with a wrong or cut-off answer, loop through the same tool, or answer after its tool failed. NexAITrace reads the agent's own steps (OpenTelemetry GenAI conventions), so it sees those failures.

## What is a silent failure in an AI agent?

A run that reported success but went wrong. NexAITrace flags answers cut off at the output limit, likely loops, answers given after the last tool failed, empty answers, runs that never finished and searches that found nothing.

## Is there a self-hosted alternative to LangSmith or Langfuse?

Yes. NexAITrace is self-hosted only: one container and PostgreSQL in your cloud, with no calls home. Langfuse and Arize Phoenix can be self-hosted too, and LangSmith on its Enterprise plan. [See how they compare](https://github.com/nexaitrace/docs/blob/main/docs/compare.md).

## Does any data leave my cloud?

No. NexAITrace sends nothing to NexSevai: no telemetry, no analytics, and licence keys are checked offline. It only calls out where your admins set it up: alert destinations, your email server, your sign-in provider, and the model providers your apps call through the gateway.

## How does it handle personal data such as Aadhaar and PAN numbers?

By default, prompts, answers and tool inputs and outputs are removed as soon as they arrive; timings, errors, models, tokens and cost are kept. If an admin chooses to keep content, emails, phone numbers, Aadhaar numbers, PAN, card and account numbers, keys and passwords are masked before anything is stored. Names, addresses and health details in free text are not detected, so keep content off for projects that handle them.

## Which agent frameworks does it work with?

Any app that sends OpenTelemetry traces over OTLP/HTTP. We have checked LangChain and LangGraph, the OpenAI SDK and Agents SDK, Azure OpenAI, the Anthropic SDK, LlamaIndex, CrewAI, Pydantic AI, Semantic Kernel (Python and .NET), AutoGen and the Vercel AI SDK. [Set-up guides](https://github.com/nexaitrace/docs/blob/main/guides/README.md).

## Do I have to change my code?

Not necessarily. Three ways in: a launcher that adds OpenTelemetry to a Python app without code changes; the LLM gateway, where you change only the model client's base URL; and an MCP proxy that records tool calls without changing the agent or the server. If you already use OpenTelemetry, point its exporter at NexAITrace.

## Can an AI coding agent install it for me?

Yes, that is what our step-by-step install instructions for AI coding agents are for. Ask your coding agent: "Install NexAITrace and connect this app, following https://github.com/nexaitrace/docs/blob/main/install/AGENTS.md". It starts NexAITrace with Docker, fills in the settings (including your first project and its key) and connects your app, with no browser step. You then sign in to see the runs.

## Our company network blocks nexaitrace.com. Where else are the docs?

On GitHub: [github.com/nexaitrace/docs](https://github.com/nexaitrace/docs) has the same docs, set-up guides, install files, and Terraform and Helm templates, and its AGENTS.md lets an AI coding agent install NexAITrace from there. The container image is on GitHub too: ghcr.io/nexaitrace/nexaitrace.

## Can you help us try it on our own agent?

Yes: the free AI Agent Health Check. We set NexAITrace up with you in your cloud on a call, connect one agent, and after a week send a short report on silent failures, slow steps, cost and personal data in answers. [Free health check](https://github.com/nexaitrace/docs/blob/main/docs/health-check.md).

## Does NexAITrace help with India's DPDP Act?

It is designed to add as little risk as possible: it runs in your cloud (an Indian region if you choose), sends nothing to NexSevai, removes prompts and answers by default, masks Aadhaar, PAN and other personal data when content is kept, and deletes data on schedule. It is not a compliance certification or legal advice. [NexAITrace and the DPDP Act](https://github.com/nexaitrace/docs/blob/main/docs/dpdp-act.md).

## Is there a security overview for our security team?

Yes: [nexaitrace.com/security](https://github.com/nexaitrace/docs/blob/main/docs/security.md) (also as a PDF) covers where it runs, what is stored, masking, access control, the audit log, the gateway, the software supply chain and vulnerability reports.

## Does it slow my agent down?

OpenTelemetry exporters send in the background. The gateway adds about 8 ms at the median in our measurements and is fail-open: if NexAITrace's database is down, model calls still go through. [Benchmarks and method](https://github.com/nexaitrace/docs/blob/main/docs/benchmarks.md).

## Can it alert us when something goes wrong?

Yes, by email, Slack or Microsoft Teams: error rate, slow answers, model cost, tool failures, thumbs-down feedback, an agent that went quiet, silent failures, a drop in answer quality, and the monthly budget. Every alert links to the runs behind it.

## Can it stop runaway model costs?

Yes, for calls through the gateway: set a monthly budget per project, per agent or per end user, and calls over it are stopped with HTTP 429 before they reach the model provider.

## Can I ask questions about my agents in plain words?

Yes. Ask NexAITrace answers questions such as "Why did runs fail in the last 24 hours?" from your monitoring data, with links to the runs. It uses an AI model you connect (Azure OpenAI, Claude, or any OpenAI-compatible API), can only read data, and does not see prompts or answers unless the project keeps them.

## What do I need to run it?

Docker with Compose for a quick start, about ten minutes. For production: one container (amd64 or arm64) and PostgreSQL 14 or newer. There are Terraform templates for Azure Container Apps, Google Cloud Run and AWS ECS Fargate. [Quick start](https://github.com/nexaitrace/docs/blob/main/docs/quick-start.md).

## How much does it cost?

Two editions. Community is free: 1 project, 3 people, 14 days of data, every monitoring feature. Enterprise is ₹2,999 a year per company for everything: any number of installations, unlimited projects, people and data retention, plus WhatsApp support and a set-up call. It is free for the first 30 days. No per-seat or usage fees. [Pricing](https://github.com/nexaitrace/docs/blob/main/docs/pricing.md).

## Is NexAITrace open source?

No. It is proprietary software that you run yourself, with a free Community edition.

## Is it ready for production?

NexAITrace is in beta (version 0.2). On one laptop it handled 160 agent runs a second with p95 under 50 ms. Try it on a non-critical agent first, and tell us what breaks.

## Who is behind NexAITrace, and how do I get help?

NexSevai Technologies, a small company in Tamil Nadu, India. Email hello@nexsevai.com or WhatsApp +91 70106 03508.

---
Also on the web: https://nexaitrace.com/faq
