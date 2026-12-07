# Privacy and data

NexAITrace runs in your cloud. It sends nothing to NexSevai: no telemetry, no analytics, and licence keys are checked
offline. It only calls out where your admins set it up: alert destinations, your email server, your sign-in
provider, and the model providers your apps call through the gateway.

## Prompts and answers

Each project has a content policy:

- **No content** (the default): prompts, answers and tool inputs/outputs are removed as soon as data arrives, even if
  an app sends them. Timings, errors, models, tokens and cost are kept.
- **Content kept, personal data masked** (set by an admin): kept for debugging, with personal data masked first.

## What is masked

| Kind | Example | Becomes |
|---|---|---|
| Email address | `ravi@example.com` | `[EMAIL]` |
| Phone number (Indian mobiles with or without +91, international, local) | `98765 43210` | `[PHONE]` |
| Aadhaar (12 digits with a valid Verhoeff check digit) | `2345 6789 0124` | `[AADHAAR]` |
| PAN | `ABCPE1234F` | `[PAN]` |
| Card and account numbers (13 to 19 digits) | `4111 1111 1111 1111` | `[NUMBER]` |
| Keys, tokens and passwords | `api_key=...`, `Bearer ...`, JWTs, AWS keys, connection strings | `[REDACTED]` and similar |

Error messages are always masked. User IDs that are email addresses are replaced by a stable pseudonym (searching by
the email still works). Answers are also checked for personal data, and only the kinds found are stored (for
example "phone, PAN"), never the values.

Names, addresses and health details in free text are **not** detected: keep "no content" for projects that handle
them.

## Retention and audit

Data older than `NEXAITRACE_RETENTION_DAYS` (default 30) is deleted every six hours; the [edition](https://github.com/nexaitrace/docs/blob/main/docs/editions.md)
may keep less. Every view of a project's data and every change is written to an append-only, tamper-evident audit
log, kept for `NEXAITRACE_AUDIT_RETENTION_DAYS` (default 365).

## Help & feedback

Messages people send from NexAITrace's Help page stay inside your installation (Admin → Feedback) unless an admin sets
a support address to email them to.
