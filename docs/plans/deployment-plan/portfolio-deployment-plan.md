# Deployment Plan: Live Public Demo (Vercel + Cloud Run + Supabase)

**Status:** live. Updated 2026-12-20.
**Live frontend:** https://caresetu-frontend.vercel.app
**Live backend:** https://caresetu-backend-918323887354.asia-south1.run.app
**Health check:** https://caresetu-backend-918323887354.asia-south1.run.app/health
**Source of truth:** `.github/workflows/deploy.yml`

---

## 1. Current topology

```
Vercel (frontend)  --cross-origin REST + JWT-->  Cloud Run (backend)
https://caresetu-frontend.vercel.app              caresetu-backend, asia-south1
       |                                                  |
       |                                                  | DATABASE_URL
       |                                                  v
       +----------------------------> Supabase Postgres (observability included)
```

- The frontend is a Next.js app deployed from `apps/frontend` on Vercel.
- The backend is a FastAPI app deployed from source with `gcloud run deploy --source apps/backend`.
- The outbox dispatcher runs in-process inside the Cloud Run service. There is no separate worker in production.
- Browser sessions are split-origin: Vercel and Cloud Run are different sites. Read ADR-0007 before touching auth, cookies, CORS, middleware or deploy env.

---

## 2. Deploy workflow

`.github/workflows/deploy.yml` runs on push to `main` and manual dispatch. It is the sole automated backend deploy trigger.

1. `gate`: calls the reusable CI workflow (lint, typecheck, unit, page budget, migration check, integration, backup smoke, e2e, scans).
2. `migrate-and-seed`: applies `alembic upgrade head` against Supabase and runs `python -m scripts.seed_demo` from `apps/backend`.
3. `deploy-cloudrun`: authenticates with `GCP_SA_KEY`, verifies the consolidated profile-media secret, deploys the backend to Cloud Run, promotes an env-bearing revision, and asserts candidate env and secret bindings plus the profile-media canary.

Vercel deploys the frontend from the same push. A frontend build can briefly race the migration; the app returns a normal error envelope until the schema is ready, then the user retries.

Repository variables used by the live gates:

| Variable                  | Purpose                                                    |
| :------------------------ | :--------------------------------------------------------- |
| `GCP_PROJECT_ID`          | Google Cloud project for `gcloud`                          |
| `LIVE_BACKEND_URL`        | backend URL used by `live-verify.yml` and keep-warm checks |
| `LIVE_FRONTEND_URL`       | frontend URL used by live checks                           |
| `AI_MONTHLY_BUDGET_PAISE` | nightly rollup cap for the `ai_budget` alert               |

Repository secrets include `GCP_SA_KEY`, `SUPABASE_DATABASE_URL`, `IAM_MFA_SECRET_KEY`, and `APP_SECRETS_JSON`. Values are never committed.

---

## 3. Cloud Run service configuration

The deploy step uses these fixed runtime knobs:

| Setting       | Value                                                                                        | Why                                                          |
| :------------ | :------------------------------------------------------------------------------------------- | :----------------------------------------------------------- |
| Service       | `caresetu-backend`                                                                           | stable public service name                                   |
| Region        | `asia-south1`                                                                                | close to the India audience and Supabase                     |
| Source        | `apps/backend`                                                                               | Cloud Build builds from source                               |
| Auth          | `--allow-unauthenticated`                                                                    | public demo API behind app-level JWT and rate-limit gates    |
| CPU / memory  | `1` / `512Mi`                                                                                | small, predictable footprint                                 |
| Min instances | `0`                                                                                          | scales to zero when idle                                     |
| Max instances | `1`                                                                                          | single-instance posture; the dispatcher must never run twice |
| Dispatcher    | `DISPATCHER_MODE=inprocess`, `DISPATCHER_IN_PROCESS_ENABLED=true`                            | one poll loop inside the web process                         |
| Demo          | `DEMO_MODE=true`, `SMS_PROVIDER=mock`                                                        | OTP shown in the UI, no SMS spend                            |
| Gateway       | `GATEWAY_JWT_VERIFY_ENABLED=true`, `GATEWAY_RATE_LIMIT_ENABLED=true`                         | app-level protection on public endpoints                     |
| CORS          | `CORS_ALLOWED_ORIGINS=https://caresetu-frontend.vercel.app`                                  | exact Vercel origin, no wildcard                             |
| Observability | `LOG_FORMAT=json`, `OTEL_ENABLED=true`, `METRICS_ENABLED=true`, `OBSERVABILITY_ENABLED=true` | live telemetry and aggregates                                |

Capacity is declarative. Raising `max-instances` is a config change, not a code change, but any move above one instance must first address the single-dispatcher rule in `worker-outbox-runbook.md`.

---

## 4. Config and secret model

Backend values are set in two ways in `deploy.yml`:

- Plain env values in `--set-env-vars` for non-secret configuration and public vendors (for example `GRAFANA_URL`, `AI_BASE_URL`, `AI_MODEL`, alert thresholds).
- Secret Manager binding via `--set-secrets APP_SECRETS_JSON=APP_SECRETS_JSON:latest` for the consolidated secret bundle.

Do not move a secret into `--set-env-vars`. Do not hard-code a live URL in application code. The frontend reads `NEXT_PUBLIC_API_BASE_URL` from the Vercel project and inlines it at build time. The frontend Sentry RUM and source-map upload values are also Vercel build-time settings.

---

## 5. Operational caveats (accepted)

| Caveat                                        | Impact                                           | Handling                                                                                   |
| :-------------------------------------------- | :----------------------------------------------- | :----------------------------------------------------------------------------------------- |
| `min-instances=0`                             | first request after idle may see a wake-up delay | the latency probe discards one warm-up request; do not quote wake-up as steady-state p95   |
| `max-instances=1`                             | one running service instance                     | required by the in-process dispatcher; scale-out needs a dispatcher placement change first |
| Supabase free tier can pause after inactivity | database unavailable until restored              | restore from the dashboard before a demo                                                   |
| No automated Supabase backups                 | manual `pg_dump` only                            | acceptable for demo data                                                                   |
| Mock SMS                                      | OTP is shown in the UI                           | deliberate portfolio-only demo behavior                                                    |
| Real AI provider under demo                   | small metered spend                              | budget meter is observe-and-warn, capped by config and repo variable                       |

---

## 6. Verification

Run these against the live URLs from a local shell with `LIVE_BACKEND_URL` and `LIVE_FRONTEND_URL` set:

```text
npm run check:latency -- --backend-url https://caresetu-backend-918323887354.asia-south1.run.app --iterations 20 --p95-threshold-ms 2000
node scripts/py.cjs scripts/security_posture.py --no-retry
```

Repo harness before deploy:

```text
npm run lint
npm run typecheck
npm run test:unit:backend
npm run test:unit:frontend
npm run migration-check
```

Measured production numbers and methodology are recorded in `docs/portfolio/production-metrics.md`.

---

## 7. Future migration path: single VM (roadmap PHASE-14B)

The roadmap launch target remains one VM with `FastAPI + worker + Next.js + Postgres + MinIO + Caddy edge + backup cron`. The current free-tier artifacts map to it as follows:

| Current artifact                        | VM replacement                                                         |
| :-------------------------------------- | :--------------------------------------------------------------------- |
| Cross-origin `NEXT_PUBLIC_API_BASE_URL` | same-origin `/api/*` via `deploy/edge/Caddyfile`; unset the env var    |
| Cloud Run service                       | systemd service running `uvicorn app.main:app`                         |
| In-process dispatcher                   | one `python -m worker.main` systemd unit                               |
| Supabase `DATABASE_URL`                 | local PostgreSQL URL; `alembic upgrade head` at deploy                 |
| Supabase Storage                        | local MinIO or kept object storage                                     |
| Vercel                                  | `next build && next start` behind Caddy                                |
| `CORS_ALLOWED_ORIGINS`                  | empty for same-origin                                                  |
| `DEMO_MODE=true`                        | `false` with a real SMS provider                                       |
| No automated backups                    | `deploy/cron/backup.sh` plus `deploy/cron/caresetu-backup.cron`        |
| Scheduled rollup on GitHub Actions      | VM cron beside the backup job; `python -m worker.rollup` is idempotent |

---

## 8. History note

The original portfolio deployment used Render. That plan and its `render.yaml` are gone. The migration to Cloud Run kept the product topology the same (Vercel frontend, separate backend origin, Supabase database) and replaced only the backend host and deploy mechanism. ADR-0007's session-transport rules still apply because the deployment remains split-origin.
