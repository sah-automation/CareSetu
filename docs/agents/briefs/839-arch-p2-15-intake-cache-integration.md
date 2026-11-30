# Brief - #839 ARCH-P2 intake detail and pre-summary cache integration verification

**Ticket:** #839 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~6K tokens (budget 10K) - within budget

## Scope

Integration coverage for the intake detail and pre-summary caches using real Postgres and fake Redis. Prove hits, misses, invalidation after submit, re-record, patient edits, and doctor review, Redis error fallback, malformed payload as miss, and the PHI gate. Count SQL statements through the engine listener. Skip cleanly without Postgres.

Acceptance criteria:

- [ ] First read executes SQL; fresh second read does not for detail and pre-summary.
- [ ] Each relevant mutation invalidates the correct key.
- [ ] Redis miss or error falls back to SQL.
- [ ] A malformed payload is a miss.
- [ ] The PHI gate is respected.
- [ ] The suite skips cleanly without native Postgres.

## Read-list (in order)

1. Shared integration fixtures from #829 - fake Redis, SQL counter, facade builder, and skip behavior (~1.5K).
2. Intake cache facade methods - `get_intake`, `get_pre_summary`, `submit_intake`, `re_record_intake`, `save_patient_edits`, `finalize_review`, the intake namespace, TTL, and the PHI gate (~2.5K).
3. Existing directory cache integration test - setup, assertions, and teardown style (~1.5K).
4. Integration README - the exact run command and Postgres expectation (~0.5K).

## Do NOT read

- Frontend code, pipeline internals, or unrelated modules.
- `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:integration`

Baseline note (2026-11-02): the suite fails early on `test_consent_check_gate.py::test_p95_latency_under_50ms` (p95 171.90ms against a 50ms threshold on this machine). That test is hardware-dependent and the failure is pre-existing, not an ARCH-P2 regression. Run your focused test and treat the latency test as a known baseline defect.

## Done-verify (acceptance criteria to commands)

- The focused intake cache integration test.
- `npm run test:integration`.

## Handoff notes

- Exercise both cache keys: intake detail and pre-summary. A first read executes SQL; a fresh second read does not.
- Seed intake data through the facade. Use the real Postgres engine and a fixture patient and intake.
- Invalidate through the real mutation methods: submit, re-record, patient edits, and doctor review. Assert the next read executes SQL for the affected key only.
- The cache is PHI-gated. Run with `PHI_CACHE_ENABLED=true` and a configured Redis, then with the gate disabled, and assert hits only when enabled.
- For Redis error fallback, make the fake client raise on get or set and assert the read still returns from SQL.
- For a malformed payload, seed an incompatible value into the intake namespace and assert a miss, not a typed failure.
- Count SQL with the shared listener. Do not assert private cache keys.
- Restore the shared Redis client and clean tables in teardown. Skip cleanly without native Postgres.



