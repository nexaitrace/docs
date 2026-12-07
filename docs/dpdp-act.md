# Monitoring AI agents under India's DPDP Act

India's Digital Personal Data Protection Act, 2023 (DPDP Act) covers the personal data your AI agents handle, including what ends up in monitoring. This page explains how NexAITrace is designed to add as little risk as possible. It is not legal advice, and using NexAITrace does not by itself make you compliant.

## Monitoring data stays with you

- NexAITrace runs in your own cloud or data centre. To keep data in India, run it in an Indian region (for example Azure Central India, AWS Mumbai or Hyderabad, Google Cloud Mumbai or Delhi) or on your own servers.
- NexSevai never receives your data: no telemetry, no analytics, and licence keys are checked offline. So monitoring does not send your users' data to another company.

## Collect less

- By default, prompts, answers and tool inputs and outputs are removed as soon as they arrive. Timings, errors, models, tokens and cost are kept.
- If an admin chooses to keep content for debugging, email addresses, phone numbers, Aadhaar numbers, PAN, card and account numbers, keys and passwords are masked before anything is stored. Error messages are always masked.
- User IDs that are email addresses are replaced by a stable pseudonym.
- Names, addresses and health details in free text are **not** detected. Keep content off for projects that handle them.

## Keep it only as long as needed

Data older than your retention setting (30 days by default) is deleted automatically every six hours. The free Community edition keeps at most 14 days.

## Know who saw what

Single sign-on, access per project, and a tamper-evident audit log of every view of a project's data and every change (kept for a year by default).

## What NexAITrace does not do

- It does not handle consent, privacy notices or requests from the people your agents serve: those stay with your app and your processes.
- There is no tool yet to find and delete one person's records on request. With content off, the main personal data stored is the user ID your app sends, and retention deletes it on schedule.
- It has no SOC 2 or ISO 27001 certification yet. The [security overview](https://github.com/nexaitrace/docs/blob/main/docs/security.md) describes how it works, for your security team's review.

## More detail

[Privacy and data](https://github.com/nexaitrace/docs/blob/main/docs/privacy.md) (exact masking rules and settings) · [Security overview](https://github.com/nexaitrace/docs/blob/main/docs/security.md) · Want to see it on one of your agents? Try the [free AI Agent Health Check](https://github.com/nexaitrace/docs/blob/main/docs/health-check.md).

---
Also on the web: https://nexaitrace.com/dpdp
