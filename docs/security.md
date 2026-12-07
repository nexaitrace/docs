# Security overview

NexAITrace is self-hosted monitoring for AI agents and LLM apps. It runs entirely in your cloud: your traces, prompts and answers never reach NexSevai. This page explains what it stores, how it protects it, and what you control.

## 1. Where it runs and what talks to what

Your AI agent → OpenTelemetry (OTLP/HTTP), LLM gateway or MCP proxy → NexAITrace (1 container) → Your PostgreSQL

- Everything above runs in **your** cloud account or data centre, in the region you choose (Azure, AWS, Google Cloud, Kubernetes or on-premises). You control the network, TLS, backups and access.
- **No telemetry and no calls home.** NexAITrace sends nothing to NexSevai: no usage data, no analytics. Licence keys are signed and **checked offline**; when a key expires it keeps working for 30 days, then falls back to the free Community limits. Data collection never stops because of a licence.
- It only connects out where your admins configure it: alert destinations (email server, Slack, Microsoft Teams), your sign-in provider, the model providers your apps call through the gateway, and the AI model you connect for "Ask NexAITrace".

## 2. What is stored

**Always kept** Timings, errors, the steps of each run, model names, token counts, cost estimates, tool names, release and environment labels.

**Prompts and answers** **Removed on arrival by default**, even if an app sends them. An admin can switch a project to "content kept, personal data masked".

## 3. Personal data masking (when content is kept)

| Kind | Example | Stored as |
|---|---|---|
| Email address | `ravi@example.com` | `[EMAIL]` |
| Phone number (Indian and international) | `98765 43210` | `[PHONE]` |
| Aadhaar (12 digits with a valid check digit) | `2345 6789 0124` | `[AADHAAR]` |
| PAN | `ABCPE1234F` | `[PAN]` |
| Card and account numbers (13–19 digits) | `4111 1111 1111 1111` | `[NUMBER]` |
| Keys, tokens, passwords, connection strings | `api_key=…`, `Bearer …` | `[REDACTED]` |

- Error messages are always masked. User IDs that are email addresses are replaced by a stable pseudonym.
- Answers are checked for personal data and only the *kinds* found are recorded, never the values.
- **Not detected:** names, addresses and health details in free text. Keep content off for projects that handle them.

## 4. Access control

- Sign-in: built-in accounts (passwords stored as scrypt hashes), single sign-on with any OpenID Connect provider (Microsoft Entra ID, Google, Okta, Keycloak…), or Azure App Service / Container Apps authentication.
- Sessions: random tokens in HttpOnly, SameSite cookies; only a hash of the token is stored. Repeated failed sign-ins are slowed down. Every form is protected against cross-site requests.
- Roles: admins, and per project owners and viewers. People see only the projects they belong to.
- Agents send data with a per-project ingestion key; the read API uses separate read keys. Keys are stored as hashes.

## 5. Audit and retention

- Every view of a project's data and every change is written to an append-only, **tamper-evident audit log** (each entry is chained to the previous one by a hash; the chain can be verified). Kept 365 days by default.
- Trace data older than your retention setting (default 30 days; the edition may keep less) is deleted automatically every six hours.
- Secrets you store in NexAITrace (SMTP password, webhook URLs, the AI model key) are encrypted at rest.

## 6. The LLM gateway and AI features

- Your model provider key travels in the request as usual; **NexAITrace never stores or logs it**. Recording happens after the answer is sent ("fail-open"): if NexAITrace's database is down, model calls still work.
- "Ask NexAITrace" and the optional answer-quality check use **an AI model you connect** (Azure OpenAI, Claude or any OpenAI-compatible API). They can only read monitoring data, cannot change anything, and do not see prompts or answers unless the project keeps them.

## 7. Software supply chain

- One container image, `ghcr.io/nexaitrace/nexaitrace` (amd64, arm64), running as a non-root user.
- Every release image is scanned for known vulnerabilities before publishing (releases with fixable critical findings are not published), **signed with cosign** and shipped with an **SBOM**. Verify the signature before deploying: `cosign verify ghcr.io/nexaitrace/nexaitrace:0.2.4 --certificate-identity-regexp 'https://github.com/nexaitrace/nexaitrace/.github/workflows/release.yml@.*' --certificate-oidc-issuer https://token.actions.githubusercontent.com`
- The web app sends strict security headers (Content-Security-Policy, X-Frame-Options and others).

## 8. Vulnerability reports and support

- Report security issues to **hello@nexsevai.com** (subject "NexAITrace security"). We reply within 2 working days. Critical issues: a fixed release within 72 hours of confirming the issue, announced to every customer.
- The current minor release and the one before it receive security fixes.

## 9. What NexAITrace does not claim

- NexAITrace has no third-party security certification yet (for example SOC 2 or ISO 27001). Because it runs in your environment, your own controls and certifications cover where the data lives.
- It helps keep AI logs that contain personal data inside your own cloud and masked, but it does not by itself make a system compliant with any law or regulation.

---
Also on the web: https://nexaitrace.com/security
