# Brief - #841 ARCH-P2 provider health cache integration verification

**Ticket:** #841 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~5K tokens (budget 10K) - within budget

## Scope

Integration coverage for the provider health cache using real Postgres and fake Redis. Prove hits, misses, TTL behavior, Redis error fallback, and malformed payload as miss. This cache is non-PHI, so no PHI gate case is required. Count SQL statements through the engine listener. Skip cleanly without Postgres.

Acceptance criteria:

- [ ] First read executes SQL; fresh second read does not.
- [ ] TTL expiry causes the next read to execute SQL.
- [ ] Redis miss or error falls back to SQL.
- [ ] A malformed payload is a miss.
- [ ] The suite skips cleanly without native Postgres.

## Read-list (in order)

1. Shared integration fixtures from #829 - fake Redis, SQL counter, facade builder, and skip behavior (~1.5K).
2. Provider health cache facade method - `get_quality`, the provider health namespace, TTL, and the date-range key (~2K).
3. Existing directory cache integration test - setup, assertions, and teardown style (~1.5K).
4. Integration README - the exact run command and Postgres expectation (~0.5K).

## Do NOT read

- Frontend code or provider health aggregation internals beyond the read cache behavior.
- `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:integration`

Baseline note (2026-11-02): the suite fails early on `test_consent_check_gate.py::test_p95_latency_under_50ms` (p95 171.90ms against a 50ms threshold on this machine). That test is hardware-dependent and the failure is pre-existing, not an ARCH-P2 regression. Run your focused test and treat the latency test as a known baseline defect.

## Done-verify (acceptance criteria to commands)

- The focused provider health cache integration test.
- `npm run test:integration`.

## Handoff notes

- Call `get_quality` with a fixed date range. A first read executes SQL; a fresh second read does not.
- Seed the underlying provider health data through the facade or the existing fixture path. Do not insert raw SQL unless no facade path exists.
- This cache has TTL-only behavior and no invalidation entry point. For TTL behavior, use a short configured TTL or delete the cached entry through the fake Redis and assert the next read executes SQL. Do not invent an invalidation API.
- For Redis error fallback, make the fake client raise on get or set and assert the read still returns from SQL.
- For a malformed payload, seed an incompatible value into the provider health namespace and assert a miss, not a typed failure.
- The cache is non-PHI. Do not add a PHI gate assertion.
- Count SQL with the shared listener. Do not assert private cache keys.
- Restore the shared Redis client and clean tables in teardown. Skip cleanly without native Postgres.



