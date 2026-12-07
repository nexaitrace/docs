# About NexAITrace

NexAITrace is self-hosted monitoring for AI agents. It is made by NexSevai Technologies, a small software company in Tamil Nadu, India.

## What it is

The monitoring layer that sits beside your AI agents. It records each run step by step, finds failures that look like success, tracks cost, and alerts your team. It runs inside your own cloud as one container and PostgreSQL, and is built on OpenTelemetry, so it works with most agent frameworks.

## What it is not

- Not an agent builder, a chatbot platform or a workflow tool: you build agents with your own framework.
- Not a model provider: your agents keep calling the models they already use.
- Not a hosted service: there is no NexAITrace cloud, and your data never comes to us.
- Not an evaluation or prompt-management suite. [How it compares with Langfuse, LangSmith and Arize Phoenix](https://github.com/nexaitrace/docs/blob/main/docs/compare.md).

## Who it is for

- Teams running AI agents in production that need to see why runs fail and what they cost.
- Companies that can't send agent data to an outside service: healthcare, finance and insurance.
- Indian companies that need Aadhaar, PAN and phone numbers masked, and support and billing in India.
- Agencies and IT services firms that build agents for clients and run them in the client's cloud.

## Why we built it

Most agent monitoring is either a hosted service or needs several databases to run yourself. We wanted one that is simple to run in your own cloud, keeps personal data out by default, and is priced for small teams.

## Where it stands

NexAITrace is in beta (version 0.2). It is new and made by a small team, so we publish what we have checked: [frameworks and known gaps](https://github.com/nexaitrace/docs/blob/main/docs/frameworks.md), [benchmarks and method](https://github.com/nexaitrace/docs/blob/main/docs/benchmarks.md), the [security overview](https://github.com/nexaitrace/docs/blob/main/docs/security.md) and [runnable examples](https://github.com/nexaitrace/examples).

## Contact

NexSevai Technologies, Tamil Nadu, India · [hello@nexsevai.com](mailto:hello@nexsevai.com) · WhatsApp +91 70106 03508 · [LinkedIn](https://www.linkedin.com/company/144110443/) · [nexsevai.com](https://nexsevai.com/)

---
Also on the web: https://nexaitrace.com/about
