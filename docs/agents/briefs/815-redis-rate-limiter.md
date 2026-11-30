# Brief - 815 Redis-backed rate limiter with local fallback

**Ticket:** #815 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~4K tokens (budget 10K) - within budget

## Scope

Extend the existing rate limiter with a selectable backend. Keep the in-memory fixed-window limiter as the default and preserve its constructor behaviour for existing tests. Add a Redis backend that performs one atomic server-side increment-and-expire, so two web processes cannot both create a fresh window. The auth and intake surfaces remain independent buckets with their own limits and windows. The Redis backend returns the same 429 error envelope and `Retry-After` header as the in-memory backend. On a Redis error during a check, fall back to the local backend for that request and log a bounded-rate warning; do not fail open and do not fail the request.

Acceptance criteria (verbatim):

- [ ] `RATE_LIMIT_BACKEND` (default `memory`), `REDIS_RATE_LIMIT_KEY_PREFIX`, and `RATE_LIMIT_TIERS` are added and validated; `redis` requires a non-empty Redis URL.
- [ ] A small factory chooses the backend from configuration and receives the shared Redis client.
- [ ] The Redis backend uses one atomic operation per check and keeps the existing per-IP key shape under the configured prefix.
- [ ] The 429 envelope and `Retry-After` are identical across backends.
- [ ] Auth and intake buckets remain independent.
- [ ] Redis errors fall back to local limiting for that request.
- [ ] `RATE_LIMIT_TIERS` is parsed and validated but not applied; existing effective limits are unchanged.
- [ ] Existing in-memory limiter tests pass unchanged.

## Read-list (in order)

1. `app/gateway/rate_limit.py` - `RateLimitMiddleware`, `_surface_for`, `_limits_for`, bucket storage, 429 path, `Retry-After` (~1.2K).
2. `app/main.py` - where the limiter middleware is installed (~0.3K).
3. `app/redis.py` from #812 - the shared client accessor (~0.2K).
4. `tests/unit/test_gateway.py` - rate-limit sections, per-IP isolation, surface tests (~1.2K).
5. `app/config.py` - `Settings` fields and `__post_init__` (~0.6K).

## Do NOT read

- Other gateway middleware; unrelated modules; frontend; `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:backend` - green after #812.
- `npm run typecheck:backend` - green after #812.
- Full `npm run typecheck` has a pre-existing frontend declaration failure unrelated to ARCH-P1.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:backend` - memory backend unchanged, Redis 429/header, independent buckets, Redis-error fallback, factory selection, missing-URL rejection.
- `npm run typecheck:backend`.

## Handoff notes

- Keep the current in-memory limiter as the default and keep its constructor behaviour so existing tests pass unchanged.
- Backend contract: one async check receiving a bucket key, a limit, and a window, returning allowed plus retry-after seconds.
- Redis uses one atomic operation to increment and set expiry on the first hit. Key is the configured prefix plus the surface plus the same per-IP shape as today.
- On a Redis error, use the local backend for that request and warn at a bounded rate. Never fail open and never fail the request.
- The limiter still runs outermost, before JWT verification. Parse and validate `RATE_LIMIT_TIERS`, but do not apply it; effective limits stay the existing auth and intake settings.
- Auth and intake surfaces remain independent buckets.



