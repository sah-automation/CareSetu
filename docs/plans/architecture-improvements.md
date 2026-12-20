# Architecture Improvements Implementation Order

**Status:** Phases 1-3 implemented (#811-#824 closed; latency #901-#904 closed). Phase 4 remains the open scope: load validation before production traffic at each scale tier.
**Reference plans:** the original standalone CAP, latency and scale-ready plans no longer exist. Their delivered decisions are recorded in ADR-0036 (CAP policy: hybrid CP/AP).

---

## Phase 1: Foundation (CAP Policy + Scale Plan Phase 1) - implemented

**Goal:** Single PR establishing hybrid CP/AP architecture with config-driven scale switches.

### Files to Create

- `apps/backend/app/redis.py` - Centralized Redis client (optional, backward compatible)
- `apps/backend/app/db/engine.py` - Engine factory with pooling + read replica engines
- `apps/backend/app/db/read_replica.py` - Middleware routing GET/HEAD to replicas; **CP paths excluded** (auth, consent check, prescriptions, audit, partner activation)
- `apps/backend/modules/iam/profile_cache.py` - Patient profile cache (5min TTL, profile update invalidation)
- `apps/backend/modules/intake/intake_cache.py` - Intake list cache (2min TTL, new intake invalidation)
- `apps/backend/modules/care/cases_cache.py` - Care cases cache (1min TTL, stage change invalidation)
- `apps/backend/modules/observability/provider_health_cache.py` - Provider health cache (30s TTL, nightly rollup)
- `docs/adr/0036-cap-policy-hybrid-cp-ap.md` - Architecture Decision Record

### Files to Modify

- `apps/backend/app/config.py` - Add fields: `db_pool_enabled`, `db_pool_size`, `db_max_overflow`, `db_pool_timeout`, `db_pool_recycle`, `database_read_urls`, `read_replica_enabled`, `read_replica_lag_tolerance_ms`, `rate_limit_backend`, `redis_rate_limit_key_prefix`, `dispatcher_mode`, `dispatcher_claim_timeout_seconds`, `dispatcher_poll_interval_seconds`, `dispatcher_batch_size`, `instance_id`, `uvicorn_workers`, `degraded_mode`, `circuit_breaker_enabled`, `module_intake_enabled`, `module_care_enabled`, `module_partner_enabled`, `module_settlement_enabled`, `module_fulfillment_enabled`, `module_notify_enabled`, `module_audit_enabled`, `module_observability_enabled`, `module_ops_enabled`, `module_diagnostics_enabled`, `sharding_enabled`, `shard_key`, `shard_count`, `multi_region_enabled`, `region`, `cross_region_replication`, `rate_limit_tiers`
- `apps/backend/app/gateway/rate_limit.py` - Add `create_rate_limiter()` factory returning Redis or in-memory limiter based on `rate_limit_backend`
- `apps/backend/app/main.py` - Wire engine factory, read replica middleware, rate limiter factory, conditional router inclusion, `degraded_mode`/`circuit_breaker_enabled` toggles, auto-generate `instance_id`
- `apps/backend/modules/partner/directory_cache.py` - Add invalidation for new events
- `apps/backend/modules/consent/redis_cache.py` - Document `check_consent` uses cache with sync invalidation
- `.env.example` - Document all new flags
- `.github/workflows/deploy.yml` - Pass `UVICORN_WORKERS` through the Cloud Run env

### Tests

- Unit tests with all flags OFF (current baseline)
- Integration: pool (`DB_POOL_ENABLED=true`)
- Integration: read replica (`READ_REPLICA_ENABLED=true`) + CP path exclusion
- Integration: redis rate limit (`RATE_LIMIT_BACKEND=redis`)

---

## Phase 2: Latency Improvements (Frontend + Caches + Session) - implemented

**Goal:** Production-grade latency within ₹2,000/mo launch budget.

### Frontend (Can start immediately)

- `apps/frontend/src/lib/queryClient.ts` - TanStack Query setup
- `apps/frontend/src/components/directory/DirectoryBrowser.tsx` - Migrate to `useQuery` (staleTime: 60s)
- `apps/frontend/src/app/(patient)/patient/page.tsx` - Migrate profile to `useQuery` (staleTime: 5min)
- `apps/frontend/src/app/(patient)/patient/intake/page.tsx` - Migrate intake list to `useQuery` (staleTime: 2min)
- `apps/frontend/src/app/(doctor)/doctor/page.tsx` - Migrate cases to `useQuery` (staleTime: 1min)
- `apps/frontend/src/lib/auth/AuthContext.tsx` - Proactive refresh timer (80% TTL) + retry logic (3 attempts, exponential backoff)
- `apps/frontend/src/lib/config.ts` - Add `ACCESS_TOKEN_TTL_SECONDS=7200`, `PROACTIVE_REFRESH_RATIO=0.8`
- `apps/frontend/next.config.js` - ISR headers for `/`, `/directory`, `/doctors`, `/labs`, `/chemists`
- `.github/workflows/keep-warm.yml` - GitHub Actions cron every 10min

### Backend (Depends on Phase 1 cache modules)

- `apps/backend/app/config.py` - Change `DEFAULT_ACCESS_TOKEN_TTL_SECONDS` from 900 → 7200
- Deploy: Set `GATEWAY_ACCESS_TOKEN_TTL_SECONDS=7200` in the Cloud Run env (`.github/workflows/deploy.yml`)

### Tests

- Integration: backend Redis caches (profile, intake list, cases, provider health)

---

## Phase 3: AI Async + Enterprise Features (Scale Plan Phase 2-3) - implemented

**Trigger:** When AI volume justifies async processing (target 100K DAU) or cost optimization needed.

### Files to Create

- `apps/backend/worker/ai_queue.py` - Async AI queue worker (BRPOPLPUSH, semaphore concurrency, webhook callback)
- `apps/backend/modules/intake/adapters/ai_gateway.py` - Async path in intake facade (feature-flagged by `AI_ASYNC_ENABLED`)

### Files to Modify

- `apps/backend/worker/main.py` - Gate AI queue worker via `ai_queue_worker_enabled`
- `apps/backend/app/main.py` - Module flag router guards, `degraded_mode` behavior (disable AI, reduce TTLs)
- Future: Sharding router middleware stub, multi-region config stubs

### Tests

- Integration: AI async (`AI_ASYNC_ENABLED=true` + `AI_QUEUE_WORKER_ENABLED=true`)
- Integration: dispatcher modes (`DISPATCHER_MODE=coordinated`)
- Integration: degraded mode (`DEGRADED_MODE=true`)
- Integration: module flags (`MODULE_INTAKE_ENABLED=false`)

---

## Phase 4: Load Validation - open

**Trigger:** Before production traffic at each scale tier.

| Target   | Flags                                                           | Validation                 |
| -------- | --------------------------------------------------------------- | -------------------------- |
| 1K DAU   | Rate limit + Redis + DB pool + in-process dispatcher            | p95 < SLO                  |
| 10K DAU  | Standalone worker + Redis rate limit + 2 workers + PgBouncer    | p95 < SLO                  |
| 100K DAU | AI async + queue worker + read replicas                         | p95 < SLO, TTFT p99.9 < 7s |
| 1M DAU   | Coordinated dispatcher + 4 workers + 5 replicas + Redis Cluster | p95 < SLO                  |
| 10M DAU  | Sharding + multi-region + selective modules                     | p95 < SLO                  |

---

## Rollback Procedure

All changes are additive config flags. Rollback = unset env var → system behaves identically to pre-change state.

---

## Cost Alignment

| Phase                         | Monthly Cost (₹) | Matches                           |
| ----------------------------- | ---------------- | --------------------------------- |
| Launch (Phase 1-2)            | ~2,000           | Original latency plan cost target |
| Stage 1 / 10K DAU (Phase 1-3) | ~5,000           | Original scale-plan cost target   |
