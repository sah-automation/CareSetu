# Deployment Plan - README

**Status:** live deployment on Vercel + Google Cloud Run + Supabase. Updated 2026-12-20.
**Live frontend:** https://caresetu-frontend.vercel.app
**Live backend:** https://caresetu-backend-918323887354.asia-south1.run.app
**Source of truth:** `.github/workflows/deploy.yml`

## Files

| File                           | Read when                                                                                                                |
| :----------------------------- | :----------------------------------------------------------------------------------------------------------------------- |
| `portfolio-deployment-plan.md` | Current production topology, Cloud Run settings, config/secret model, verification, caveats, future VM path. Start here. |
| `worker-outbox-runbook.md`     | Outbox/dispatcher operations: single poll loop, stranded-intake repair, in-flight claim recovery.                        |

## TL;DR

- CI (`.github/workflows/ci.yml`) is the gate for every deploy.
- CD (`.github/workflows/deploy.yml`) migrates and seeds Supabase, then deploys `apps/backend` to Cloud Run in `asia-south1` with `gcloud run deploy --source`.
- Backend runs with `min-instances=0`, `max-instances=1`, `512Mi`, `1` CPU, and the dispatcher in process.
- Vercel deploys the frontend from the same push with `NEXT_PUBLIC_API_BASE_URL` pointing at the Cloud Run service.
- Demo mode shows the OTP because SMS is mocked. No real SMS spend.
- Secrets are bound through Secret Manager as `APP_SECRETS_JSON`; non-secret configuration is set with `--set-env-vars`.

Session and CORS behavior is governed by `docs/adr/0007-split-origin-deployment-session-invariants.md`. Production is split-origin, so localhost green is not sufficient; read the ADR before touching auth or deploy env.

Measured live numbers are in `docs/portfolio/production-metrics.md`.
