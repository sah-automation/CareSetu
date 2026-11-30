# Brief - 820 Provider-health cache

**Ticket:** #820 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~3K tokens (budget 10K) - within budget

## Scope

A provider-health cache built on the shared cache helper, wrapping the operator quality read that includes per-provider health. Key by the requested window; TTL from `PROVIDER_HEALTH_CACHE_TTL_SECONDS`. Refresh by TTL only because the underlying nightly rollup changes on a known cadence. The payload is aggregates, so it is not gated by the PHI flag.

Acceptance criteria (verbatim):

- [ ] The operator quality read's per-provider health is served from Redis on a hit and recomputed on a miss.
- [ ] The cache key includes the requested window.
- [ ] The cache is available whenever Redis is configured and is not gated by `PHI_CACHE_ENABLED`.
- [ ] The entry expires by TTL; no explicit invalidation is required.
- [ ] Unit tests cover hit, miss, window keying, TTL pass-through, and malformed payload.
- [ ] The operator quality route returns the same body with and without the cache.

## Read-list (in order)

1. `app/cache.py` from #816 - namespace, get/set/invalidate, metrics (~0.8K).
2. `modules/observability/facade.py` - `query_quality`, `get_quality`, and the provider-health query (~0.9K).
3. `modules/observability/adapters/routes.py` - the `/v1/operator/observability/quality` route (~0.3K).
4. `tests/unit/test_directory_cache.py` - fake-Redis pattern (~0.5K).

## Do NOT read

- Rollup internals; alert rules; unrelated modules; frontend; `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:backend` - green after #816.
- `npm run typecheck:backend` - green after #816.
- Full `npm run typecheck` has a pre-existing frontend declaration failure unrelated to ARCH-P1.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:backend` - hit, miss, window keying, TTL pass-through, malformed payload.
- `npm run test:integration` - if an existing quality-read integration fixture applies.
- `npm run typecheck:backend`.

## Handoff notes

- Cache the per-provider health portion of the operator quality read, keyed by the requested window. The payload is aggregates, so it is not PHI-gated.
- Refresh by TTL only; the nightly rollup changes on a known cadence and no explicit invalidation is needed.
- The route must return the same body with and without the cache.
- Do not add provider credentials, prompts, or patient identifiers to the cached payload or logs.



