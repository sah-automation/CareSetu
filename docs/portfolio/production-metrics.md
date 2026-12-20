# CareSetu measured production metrics

These are real figures from the live CareSetu deployment, captured on 20 December 2026. They are published with their measurement method and exclusions so anyone can reproduce or challenge them. There are no synthetic demo numbers here.

## How these numbers were captured

| Source                                 | Method                                                                                                                                     |
| :------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| Latency                                | `npm run check:latency -- --backend-url https://caresetu-backend-918323887354.asia-south1.run.app --iterations 20 --p95-threshold-ms 2000` |
| Traffic, errors, cost, product funnels | Read-only SQL over the live `observability` Postgres schema                                                                                |
| Security posture                       | `node scripts/py.cjs scripts/security_posture.py --no-retry` with the two live URLs                                                        |
| Test and gate counts                   | Repository scripts, workflows and pre-commit configuration                                                                                 |

**Cold start is excluded.** The latency harness sends one unmeasured warm-up GET per endpoint before the 20 measured iterations, and the demo token is minted before the loop. A Cloud Run wake-up is therefore not counted in the p50 and p95 figures. The deployment uses `min-instances=0`, so a wake-up can happen in real traffic; it is a config decision, not an application latency figure.

## Traffic and reliability

The HTTP counter stores one row per route template, method, status class and UTC minute. It covers 9 November 2026 to 20 December 2026.

| Measure                  | Value                              |
| :----------------------- | :--------------------------------- |
| Requests                 | 130,810                            |
| Distinct route templates | 85                                 |
| 2xx responses            | 125,466                            |
| 4xx responses            | 5,165                              |
| 5xx responses            | 179                                |
| 5xx share                | 0.137%                             |
| Error fingerprints       | 25 distinct, 182 total occurrences |
| Observed window          | 42 days                            |

About 117,259 of those requests are automated keep-warm probes on `GET /health` and `GET /v1/me`. The remaining 13,551 requests are other routes. Publishing both matters: a raw request count dominated by probes would flatter the scale of the demo.

Weekly 5xx share shows the reliability trend:

| Week starting | Requests | 5xx | 5xx share |
| :------------ | -------: | --: | --------: |
| 2026-11-09    |    9,298 |  74 |    0.796% |
| 2026-11-16    |   28,086 |  16 |    0.057% |
| 2026-11-23    |   27,593 |  84 |    0.304% |
| 2026-11-30    |   21,559 |   4 |    0.019% |
| 2026-12-07    |   22,756 |   1 |    0.004% |
| 2026-12-14    |   21,518 |   0 |    0.000% |

Excluding keep-warm probes, the same trend runs 2.808%, 0.266%, 2.398%, 0.372%, 0.148% and 0.000%. The SLO objective is below 1% over a rolled day, with silence below a floor of 100 requests.

## Warm-path latency

Twenty iterations per endpoint, one unmeasured warm-up discarded, 2,000 ms p95 threshold. All endpoints passed.

| Endpoint         | p50 ms | p95 ms | Min ms | Max ms | Verdict |
| :--------------- | -----: | -----: | -----: | -----: | :------ |
| `/health`        |  254.2 |  295.0 |  217.1 |  317.8 | PASS    |
| `/v1/me`         |  270.8 |  308.1 |  240.0 |  308.9 | PASS    |
| `/v1/me/profile` |  258.9 |  414.2 |  232.2 |  439.1 | PASS    |

The server-timing header is disabled in production, so the output has no server-p95 split. Network round trip and backend time are not separated in this run. The OTel request histogram in Grafana provides that split continuously.

### Improving above latency further

These are deployment/config changes (no product code change):

- **Confirming the split first:** turn on `SERVER_TIMING_HEADER_ENABLED` in prod, then run `npm run check:latency -- --backend-url <LIVE_BACKEND_URL>`. The `server-p95` column shows backend time; the rest is network/cold start (locally `/health` is ~14ms p95).
- **Cuting cold starts:** set Cloud Run `min-instances=1` (and keep CPU allocated) so the first request does not pay wake-up time. Biggest win on the current `min-instances=0` free/shared setup.
- **Cuting round trips:** frontend (Vercel) and backend (Cloud Run) are split origins (ADR-0007), so each call pays DNS/TLS and CORS preflight. Serving the API behind a same-origin `/api` proxy reduces that overhead; keep HTTP/2 keep-alive on.
- **Staying close to users:** keeping backend in `asia-south1` (near the India audience/DB). Past this, remaining time is mostly internet distance, which config cannot remove.

## AI cost and quality

The system of record recorded 179 metered AI jobs between 30 October 2026 and 25 November 2026.

| Measure                        | Value                                                     |
| :----------------------------- | :-------------------------------------------------------- |
| Metered jobs                   | 179                                                       |
| Completed `structure` jobs     | 176                                                       |
| Failed `transcribe` jobs       | 3                                                         |
| Input tokens                   | 23,060                                                    |
| Output tokens                  | 2,595                                                     |
| Total spend                    | 84 paise, that is INR 0.84 (Mostly used free-tier)        |
| Monthly budget                 | 200,000 paise, that is INR 2,000                          |
| Budget alert threshold         | 80%                                                       |
| Current month spend at capture | 80 paise, period 1 to 31 December 2026                    |
| Provider health sample         | success rate 1.0000, p50 and p95 1,359 ms, breaker closed |

The tiny spend is a real number, not a placeholder. It shows that the metering path works end to end: a job event becomes a per-job spend row, a daily AI usage row and a budget snapshot. The circuit breaker, timeout counter and rate-limit counter are also stored, so a failure has a name rather than just a count.

## Attribution and product funnel

| Measure                | Value                                   |
| :--------------------- | :-------------------------------------- |
| Attribution edges      | 3                                       |
| Daily attribution rows | 12                                      |
| Product daily rows     | 25 days, 30 October to 10 December 2026 |
| Product events         | 240                                     |
| Intake composer opened | 223 completed events                    |
| Intake captured        | 179 completed events                    |
| Pre-summary ready      | 176 completed events                    |
| Consult complete       | 11 completed events                     |

Actor keys are one-way pseudonyms. No identity or clinical content is present in these tables.

## Reliability operations

| Measure                     | Value                                   |
| :-------------------------- | :-------------------------------------- |
| Nightly rollup runs         | 59, from 22 October to 19 December 2026 |
| Rollup rows written         | 14                                      |
| Alerts raised               | 14                                      |
| Alerts resolved             | 6                                       |
| Open `ai_egress` warnings   | 28, with 1 acknowledged                 |
| Open `outbox_dead_letter`   | 5                                       |
| Resolved `error_rate_high`  | 3                                       |
| Resolved `outbox_backlog`   | 2                                       |
| Open `queue_age`            | 2                                       |
| Open `provider_health_drop` | 1                                       |
| Resolved `breaker_open`     | 1                                       |

The feed is real. It contains both resolved and open work items, and an operator acknowledges them in the console. A green noisy dashboard would be less credible than a feed that records what actually happened.

## Security posture

Both live origins passed the repository's boundary gate:

| Check                    | Backend      | Frontend     |
| :----------------------- | :----------- | :----------- |
| HTTPS only               | PASS         | PASS         |
| TLS version              | TLSv1.3      | TLSv1.3      |
| Legacy ciphers           | none         | none         |
| Legacy TLS 1.0 or 1.1    | refused      | refused      |
| HSTS                     | 31,536,000 s | 63,072,000 s |
| `X-Content-Type-Options` | `nosniff`    | `nosniff`    |

The backend additionally serves HSTS with `includeSubDomains`, `X-Content-Type-Options`, a restrictive Content-Security-Policy header and a trace id on every response. The frontend is served from the Vercel edge with long-lived prerender caching.

## Engineering evidence

| Measure                       | Value                                                                                                                       |
| :---------------------------- | :-------------------------------------------------------------------------------------------------------------------------- |
| Backend module packages       | 15                                                                                                                          |
| Postgres schemas              | 13                                                                                                                          |
| Alembic migration files       | 52                                                                                                                          |
| FastAPI route decorators      | about 121 across 11 route files                                                                                             |
| Next.js page routes           | 49                                                                                                                          |
| Unit test definitions         | about 2,476                                                                                                                 |
| Integration test definitions  | 41                                                                                                                          |
| Playwright journey specs      | 6                                                                                                                           |
| Architecture decision records | 36                                                                                                                          |
| Standards documents           | 8                                                                                                                           |
| CI jobs                       | 12 path-filtered jobs, including lint, typecheck, unit, integration, e2e, scan, migration-check, Lighthouse and page budget |

## Reproduction notes

Do not paste tokens or DSNs into these commands. The latency harness can mint its own demo bearer because the deployment runs with `DEMO_MODE=true` and mock SMS. To query the database, use a read-only role or a SELECT-only session with your own credentials; the documents deliberately contain no connection strings.

For weekly reliability trends, group `observability.observability_http_minute` by `date_trunc('week', minute_ts)` and compute `100.0 * sum(errors) / sum(requests)`. Exclude `('/health', 'GET')` and `('/v1/me', 'GET')` to remove keep-warm traffic. For cost, read `observability_ai_job_spend` and `observability_ai_cost_budget`. For funnel steps, read `observability_product_daily`.
