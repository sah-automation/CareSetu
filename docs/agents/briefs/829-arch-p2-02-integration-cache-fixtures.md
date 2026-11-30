# Brief - #829 ARCH-P2 integration cache-test fixtures

**Ticket:** #829 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~6K tokens (budget 10K) - within budget

## Scope

Shared integration-test fixtures that every cache verification ticket reuses: a fake Redis client with get, set, delete, scan, and TTL behavior; a SQL statement counter driven by a SQLAlchemy engine event listener; and a helper that builds the relevant facade with caching enabled or disabled. Extract the fake Redis behavior already present in the directory search cache integration test without changing that test's coverage. No production behavior changes.

Acceptance criteria:

- [ ] Fake Redis supports the operations the caches use and can be installed as the shared client.
- [ ] The SQL counter counts SELECT statements only and can reset between assertions.
- [ ] The facade builder wires cache-on and cache-off configurations against the real Postgres test engine.
- [ ] The existing directory search cache integration test remains green.
- [ ] The suite skips cleanly when native Postgres is unreachable.

## Read-list (in order)

1. Integration test configuration and README - the `engine`, `migrated_schema`, `clean_tables`, and skip behavior (~1K).
2. Directory search cache integration test - the existing local `_FakeRedis` and client-swap pattern (~2K).
3. Shared read-cache helper - namespace get/set/invalidate and the PHI gate predicate (~1K).
4. Shared Redis accessor - the module-level client that tests replace (~0.5K).
5. The four cache facades - constructor parameters for TTL and cache configuration (~1.5K, read constructor and cache call sites only).

## Do NOT read

- Frontend code, unrelated write paths, or cache internals beyond what the fixtures need.
- Do not read `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:integration`

Baseline note (2026-11-02): the suite fails early on `test_consent_check_gate.py::test_p95_latency_under_50ms` (p95 171.90ms against a 50ms threshold on this machine). That test is hardware-dependent and the failure is pre-existing, not an ARCH-P2 regression. Run your focused test and treat the latency test as a known baseline defect.

## Done-verify (acceptance criteria to commands)

- `npm run test:integration` - existing directory cache test still green with the shared fixtures.

## Handoff notes

- Extract the fake Redis class from the directory cache test into a shared fixture. Keep its behavior identical, including scan-by-prefix and delete.
- Count SQL with a SQLAlchemy event listener such as `before_cursor_execute` or `after_cursor_execute`. Count only statements that start with `SELECT` after stripping leading whitespace and comments. Expose a reset between assertions.
- The engine fixture uses `NullPool`, so listener attachment must be per-engine and cleaned up.
- Install the fake Redis by replacing the shared Redis client accessor. Always restore it in teardown so other tests do not inherit it.
- Provide a helper that builds a facade with cache enabled and with cache disabled. Use the real Postgres engine and explicit cache settings. Do not add production seams just for tests.
- Keep the existing directory cache test as a regression check. If it currently defines its own fake Redis, move it to the shared fixture and leave its assertions unchanged.



