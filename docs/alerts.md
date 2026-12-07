# Alerts

## Where alerts go

Admins add destinations under **Settings → Alert destinations**:

- **Email:** needs the email server under **Settings → Email server** (SMTP with STARTTLS or SSL, and the allowed
  recipient domains).
- **Microsoft Teams:** a Teams Workflows webhook ("Post to a channel when a webhook request is received").
- **Slack:** an incoming webhook (`https://hooks.slack.com/services/...`).
- **Webhook:** any HTTPS address that accepts JSON, optionally signed with an `X-NexAITrace-Signature` header.

Each destination has a **test** button. URLs and passwords are stored encrypted.

## What can raise an alert

Project owners add rules on the project's page:

| Rule | Fires when |
|---|---|
| Error rate | the share of failed runs is over a limit |
| Slow answers (p90) | the slowest 10 % of runs take longer than a limit |
| Model cost | the cost in the window is over a limit |
| Tool failures | the share of failed tool calls is over a limit |
| Thumbs-down feedback | users gave more 👎 than a limit |
| Agent went silent | no runs arrived for the whole window |
| Silent failures | runs that said they succeeded but went wrong (cut off, loops, empty answers, answered after a tool failed) |
| Answer quality below | the average evaluation score dropped |
| Monthly budget (cost so far, or projected) | this month's model cost, or where it is heading |

An alert is sent when it starts and when it resolves, with a reminder while it lasts, and not again for the same
rule in the same window. Every alert links to the runs behind it.

## Daily summary

Owners can also switch on a daily summary per project (runs, failures, cost and what changed) to email or a channel.
