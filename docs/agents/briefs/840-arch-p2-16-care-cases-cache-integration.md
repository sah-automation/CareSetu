# Brief - #840 ARCH-P2 care cases cache integration verification

**Ticket:** #840 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~6K tokens (budget 10K) - within budget

## Scope

Integration coverage for the care cases cache using real Postgres and fake Redis. Prove hits, misses, invalidation after consult-complete and close-without-prescription on both the case and the doctor case list, Redis error fallback, and malformed payload as miss. Count SQL statements through the engine listener. Skip cleanly without Postgres.

Acceptance criteria:

- [ ] First read executes SQL; fresh second read does not for case detail and the doctor cases list.
- [ ] Stage changes invalidate the correct keys.
- [ ] Redis miss or error falls back to SQL.
- [ ] A malformed payload is a miss.
- [ ] The suite skips cleanly without native Postgres.

## Read-list (in order)

1. Shared integration fixtures from #829 - fake Redis, SQL counter, facade builder, and skip behavior (~1.5K).
2. Care cases cache facade methods - `get_case`, `list_doctor_cases`, `list_doctor_all_cases`, `mark_consult_complete`, `close_case_without_rx`, the care namespace, and TTL (~2.5K).
3. Existing directory cache integration test - setup, assertions, and teardown style (~1.5K).
4. Integration README - the exact run command and Postgres expectation (~0.5K).

## Do NOT read

- Frontend code, prescription write internals beyond the invalidation triggers, or unrelated modules.
- `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:integration`

Baseline note (2026-11-02): the suite fails early on `test_consent_check_gate.py::test_p95_latency_under_50ms` (p95 171.90ms against a 50ms threshold on this machine). That test is hardware-dependent and the failure is pre-existing, not an ARCH-P2 regression. Run your focused test and treat the latency test as a known baseline defect.

## Done-verify (acceptance criteria to commands)

- The focused care cases cache integration test.
- `npm run test:integration`.

## Handoff notes

- Exercise both the case detail key and the doctor cases list key. A first read executes SQL; a fresh second read does not.
- Seed a care case through the facade. Use the real Postgres engine and a fixture doctor and patient.
- Invalidate through the real stage-change methods: `mark_consult_complete` and `close_case_without_rx`. Assert the next case read and the next list read execute SQL. The facade invalidates the doctor key, the doctor all-cases key, and the doctor plus case key.
- The care cache is non-PHI, so no PHI gate case is required.
- For Redis error fallback, make the fake client raise on get or set and assert the read still returns from SQL.
- For a malformed payload, seed an incompatible value into the care namespace and assert a miss, not a typed failure.
- Count SQL with the shared listener. Do not assert private cache keys.
- Restore the shared Redis client and clean tables in teardown. Skip cleanly without native Postgres.



