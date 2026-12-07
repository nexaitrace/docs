[NexAITrace](https://nexaitrace.com/) › Free health check

# Free AI Agent Health Check

One week of NexAITrace on one of your AI agents, in **your own cloud**, set up with you on a call. At the end you get a short report: what is failing silently, what is slow, what it costs and where personal data shows up. Your data never leaves your cloud. Free, no obligation.

[Book a health check](https://wa.me/917010603508?text=Hi%2C%20I%27d%20like%20the%20free%20NexAITrace%20AI%20Agent%20Health%20Check) [Email us](mailto:hello@nexsevai.com?subject=NexAITrace%20AI%20Agent%20Health%20Check)[Security overview](https://github.com/nexaitrace/docs/blob/main/docs/security.md)

## How it works

1. **A 60-minute set-up call.** We install NexAITrace together in your cloud (Azure, AWS, Google Cloud or on-premises): one container and PostgreSQL, in a dev, test or production environment you choose.
2. **Connect one agent.** Usually a few environment variables, or one base URL through the LLM gateway. Prompts and answers are not stored unless you switch that on.
3. **Let it run for a week** on normal traffic. You can open NexAITrace any time and see every run.
4. **Get the report** and a 30-minute review call: the three things to fix first, with links to the runs behind each one.

## What the report covers

- **Silent failures:** runs that reported success but went wrong (answers cut off at the output limit, answers given after a tool failed, loops, empty answers).
- **Failures grouped by cause**, with how many runs and people each one affected.
- **Speed:** typical and slowest response times, and the slowest steps (model calls or tools).
- **Cost:** where the model spend goes, per model, step and user.
- **Personal data:** which kinds (phone numbers, Aadhaar, PAN, emails) appear in answers. Only the kinds are recorded, never the values.

## Sample report

### AI Agent Health Check: support-bot SAMPLE · MADE-UP DATA

7 days · 12,480 runs · NexAITrace 0.2.4 in the customer's Azure subscription

Failed runs**2.4%**

Silent failures**214**

p95 response**7.8 s**

Model cost**$412**

#### Fix first

1. **131 answers were cut off** at the output limit (`max_tokens` 512) and still counted as successes. Raise the limit for the answer step, or ask for shorter answers.
2. **`refund_policy` fails in 9% of calls** (timeouts, mostly 14:00–16:00), and in 58 runs the agent answered anyway. Add a timeout and a retry, and tell the user when the policy can't be read.
3. **38% of the cost is the answer step** on the largest model; 20 users make up 31% of all spend. Try a smaller model for the planning step and keep less chat history.

#### Also found

- 25 runs look like loops (the same tool called 6 or more times).
- Phone numbers appeared in 2.3% of answers; stored masked.
- The slowest step is `search_orders` (p95 3.9 s).

## What we need from you

- A place to run one container: a small VM, Azure Container Apps, AWS ECS, Google Cloud Run or Kubernetes.
- PostgreSQL 14 or newer, or the one in our Docker Compose file for a test set-up.
- Someone who can change your agent's settings (environment variables or the model base URL).

## Good to know

- **Your data stays with you.** NexAITrace runs in your cloud and sends nothing to us. We see only what you show us on the calls.
- **Remove it any time** with one command; nothing else in your systems changes.
- **Afterwards:** keep using it free (Community edition), or Enterprise, with everything, at ₹2,999 a year per company.

[Book a health check](https://wa.me/917010603508?text=Hi%2C%20I%27d%20like%20the%20free%20NexAITrace%20AI%20Agent%20Health%20Check) [Email us](mailto:hello@nexsevai.com?subject=NexAITrace%20AI%20Agent%20Health%20Check)

---
Also on the web: https://nexaitrace.com/health-check
