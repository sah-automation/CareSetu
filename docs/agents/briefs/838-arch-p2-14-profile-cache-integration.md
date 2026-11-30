# Brief - #838 ARCH-P2 profile cache integration verification

**Ticket:** #838 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~6K tokens (budget 10K) - within budget

## Scope

Integration coverage for the patient profile cache using real Postgres and a fake Redis client. Prove first read executes SQL, fresh second read does not, profile save invalidates, Redis miss or error falls back to SQL, a malformed payload is a miss rather than a typed failure, and the PHI gate is respected when Redis is present. Count SQL statements through the engine listener. The suite skips cleanly when Postgres is unreachable.

Acceptance criteria:

- [ ] First read executes SQL; fresh second read does not.
- [ ] Profile save invalidates the cache and the next read executes SQL.
- [ ] Redis miss or error falls back to SQL safely.
- [ ] A malformed or incompatible payload is a miss.
- [ ] The PHI gate blocks the cache when disabled and allows it when enabled.
- [ ] The suite skips cleanly without native Postgres.

## Read-list (in order)

1. Shared integration fixtures from #829 - fake Redis, SQL counter, facade builder, and skip behavior (~1.5K).
2. Profile cache facade methods - `get_patient_profile`, `save_patient_profile`, `save_patient_photo`, the profile namespace, TTL, and the PHI gate (~2K).
3. Existing directory cache integration test - setup, assertions, and teardown style (~1.5K).
4. Integration README - the exact run command and Postgres expectation (~0.5K).

## Do NOT read

- Frontend code, unrelated write paths, or cache internals beyond the observable behavior.
- `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:integration`

Baseline note (2026-11-02): the suite fails early on `test_consent_check_gate.py::test_p95_latency_under_50ms` (p95 171.90ms against a 50ms threshold on this machine). That test is hardware-dependent and the failure is pre-existing, not an ARCH-P2 regression. Run your focused test and treat the latency test as a known baseline defect.

## Done-verify (acceptance criteria to commands)

- The focused profile cache integration test.
- `npm run test:integration`.

## Handoff notes

- Call `get_patient_profile` without an explicit connection so the cache path is exercised. The facade bypasses the cache when a caller passes a connection.
- Seed a profile through the facade, not raw SQL, unless no facade path exists. Use a fixture patient identity.
- Assert SQL execution with the shared counter, not by reading cache internals.
- For invalidation, call `save_patient_profile` and assert the next read executes SQL. The facade invalidates after its own commit.
- For the malformed payload, seed an incompatible value into the profile namespace through the fake Redis, then assert the read executes SQL and returns a typed result rather than raising.
- For the PHI gate, run the cache with `PHI_CACHE_ENABLED=true` and a configured Redis, then with the gate disabled. Expect a cache hit only when enabled.
- Restore the shared Redis client and clean tables in teardown so other integration tests are isolated.
- Keep the skip behavior: no native Postgres means skip, not fail.



