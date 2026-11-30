# Brief - #832 ARCH-P2 keep-warm workflow

**Ticket:** #832 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~2K tokens (budget 10K) - within budget

## Scope

Add a GitHub Actions keep-warm workflow for the free-tier backend. It runs every ten minutes and supports manual dispatch. It pings the standard health endpoint with bounded retry, carries no credentials, and fails only when the endpoint returns a non-success status or is unavailable after retries are exhausted. The workflow is visible in workflow status and harmless on always-on deployments.

Acceptance criteria:

- [ ] The workflow has a ten-minute cron and workflow_dispatch.
- [ ] It calls the existing health endpoint with a bounded retry count.
- [ ] It succeeds on a 2xx response and fails after retries are exhausted.
- [ ] It carries no credentials.
- [ ] Workflow syntax validates.

## Read-list (in order)

1. Existing workflow conventions - cron, `workflow_dispatch`, `concurrency`, and retry patterns in the nightly, live-verify, and rollup workflows (~1K).
2. Live backend URL variable - the repository variable already used by live verification (~0.2K).
3. Health endpoint - the existing `/health` route and its success response (~0.3K).

## Do NOT read

- Application code beyond the health route, or deploy workflow changes beyond the new file.
- `docs/archive/`.

## Baseline verify (must pass before the first edit)

- Repository lint, or the closest workflow-validation command the repo provides.

## Done-verify (acceptance criteria to commands)

- Workflow syntax validation.
- A review of the job's failure conditions against the retry loop.

## Handoff notes

- Use `LIVE_BACKEND_URL` from repository variables, consistent with the existing live verification workflows.
- Cron is `*/10 * * * *`. Add `workflow_dispatch`.
- Use a bounded retry loop, for example five attempts with a short sleep. A 2xx response exits zero. After the last attempt, print the last status and exit nonzero.
- Carry no credentials and no bearer token. This is a public health ping only.
- Add a `concurrency` group so cron and manual runs do not stack.
- Keep the job minimal. `actions/checkout` is not needed for a curl-only job.



