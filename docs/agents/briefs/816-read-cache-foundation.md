# Brief — 816 Read-cache foundation: namespaces, TTL cap, PHI gate, metrics

**Ticket:** #816 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~4K tokens (budget 10K) — within budget

## Scope

A shared read-cache helper that every new cache uses. It owns a per-cache namespace, TTL resolution, JSON serialization with validation-as-miss, hit/miss metrics through the existing observability helper, the PHI gate, and the degraded TTL cap. A cache miss, Redis error, or malformed payload resolves to a miss and the caller recomputes from SQL; a cache problem never fails a request. The helper takes a Redis client or `None` so tests use a fake and callers can run without Redis.

Add `PHI_CACHE_ENABLED` (default false), `PROFILE_CACHE_TTL_SECONDS`, `INTAKE_CACHE_TTL_SECONDS`, `CARE_CASES_CACHE_TTL_SECONDS`, `PROVIDER_HEALTH_CACHE_TTL_SECONDS`, `DEGRADED_MODE`, and `DEGRADED_CACHE_TTL_SECONDS` with validation. The PHI gate allows the profile and intake caches only when Redis is configured and `PHI_CACHE_ENABLED=true`. The degraded cap applies at read and write time. No concrete cache is wired in this ticket.

Acceptance criteria (verbatim):

- [ ] The shared helper provides namespace-prefixed get/set/invalidate, JSON validation-as-miss, and per-cache hit/miss metrics.
- [ ] Redis errors and malformed payloads resolve to a miss without failing the caller.
- [ ] The PHI gate returns disabled unless Redis is configured and `PHI_CACHE_ENABLED=true`.
- [ ] The degraded TTL cap applies at read and write time.
- [ ] Settings defaults and validation are covered: positive TTLs, positive degraded cap, `PHI_CACHE_ENABLED=true` requires a Redis URL.
- [ ] No log line contains keys, payloads, profile fields, transcripts, or patient identifiers.
- [ ] Fake-Redis unit tests cover hit, miss, malformed payload, Redis error, TTL pass-through, degraded cap, PHI gate, and invalidation.

## Read-list (in order)

1. `app/redis.py` from #812 — shared client accessor (~0.2K).
2. `modules/partner/directory_cache.py` — namespace, serialization, miss-on-error, metrics prior art (~0.9K).
3. `observability/otel.py` — `record_cache_hit` and `record_cache_miss` (~0.3K).
4. `app/config.py` — `Settings` fields, `__post_init__`, env helpers (~1K).
5. `tests/unit/test_directory_cache.py` — fake-Redis pattern (~0.6K).
6. `tests/unit/test_observability_settings.py` — settings-test pattern (~0.6K).

## Do NOT read

- Concrete facades; unrelated modules; frontend; `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:backend` — green after #812.
- `npm run typecheck:backend` — green after #812.
- Full `npm run typecheck` has a pre-existing frontend declaration failure unrelated to ARCH-P1.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:backend` — helper unit tests and settings tests.
- `npm run typecheck:backend`.

## Handoff notes

- Suggested home: a small `app/cache.py` helper with a namespace descriptor and get/set/invalidate functions taking `Redis | None`.
- Serialization uses the existing typed models' JSON representation. A payload from an incompatible version must fail validation and become a miss, not a half-typed value.
- The PHI gate is a predicate: enabled only when Redis is configured and `PHI_CACHE_ENABLED=true`. Profile and intake caches use it; care-cases and provider-health do not.
- The degraded cap applies at both read and write time, so a previously cached long-lived entry cannot outlive the mode change by more than its own TTL.
- Do not log keys, payloads, profile fields, transcripts, or patient identifiers. Use the existing cache hit/miss metrics with one name per cache.
- No concrete cache is wired here; #817-#820 consume this helper.



