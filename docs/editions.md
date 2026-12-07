# Editions and licence keys

| Edition | Projects | People | Data kept | Price |
|---|---|---|---|---|
| Community (no key) | 1 | 3 | up to 14 days | Free |
| Enterprise | unlimited | unlimited | as long as you set | ₹2,999 a year per company (any number of installations), free for the first 30 days |

Keys issued earlier for the Team edition (5 projects, 15 people, 90 days) keep working until they expire.

"People" counts NexAITrace's own accounts (built-in sign-in and single sign-on).

## Adding a key

A key looks like `NXT1.xxxx.yyyy`. Get a free 30-day Enterprise trial key at
[app.nexaitrace.com](https://app.nexaitrace.com) (sign in, then **Get my trial key**); paid keys come from NexSevai.
Then either:

- paste it under **Settings → Licence**, or
- set `NEXAITRACE_LICENCE_KEY` on the server.

## How keys work

- Keys are signed by NexSevai and **checked on your server, offline**. NexAITrace never calls home.
- When a key expires, it keeps working for **30 days** (admins see a notice); then the Community limits apply.
- **Data collection never stops**, whatever the licence: limits only affect adding projects and people, and how long
  data is kept.
