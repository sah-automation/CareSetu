# Brief - 814 Read-replica routing with AP allowlist and CP guard

**Ticket:** #814 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~4K tokens (budget 10K) - within budget

## Scope

Optional read-replica routing for an explicit allowlist of read-only, PHI-safe request paths. Build one engine per configured replica URL, install a request-scoped middleware that selects a replica for eligible `GET`/`HEAD` requests, and have the engine router delegate `begin()` and `connect()` to that selection. Every other request, including all writes and every GET that writes audit or egress rows, stays on the primary. Replica choice is round-robin across healthy replicas with an unhealthy cooldown, falling back to the primary when none is available. A failure after a transaction starts is not retried on the primary.

Acceptance criteria (verbatim):

- [ ] `DATABASE_READ_URLS`, `READ_REPLICA_ENABLED`, `READ_REPLICA_LAG_TOLERANCE_MS`, `READ_REPLICA_RETRY_COOLDOWN_SECONDS` are added with the specified defaults and validation.
- [ ] Only allowlisted paths (`/v1/directory/search`, `/v1/directory/providers/`, `/v1/care/cases`, `/v1/me/profile`) are eligible, and only for `GET`/`HEAD`.
- [ ] The CP guard covers auth, consents, consented-read, prescriptions, care `rx` paths, audit, and partner verification inside the allowlist.
- [ ] Write-bearing GET paths (doctor patients list/detail, doctor cases list, intake review queue, consent/audit/prescription reads) are never eligible.
- [ ] A table-driven unit test covers eligible and forbidden paths.
- [ ] Round-robin, unhealthy cooldown, primary fallback, and request-context reset are tested.
- [ ] Replica engines are disposed on shutdown.

## Read-list (in order)

1. `app/db/engine.py` from #813 - primary engine factory, the `begin()`/`connect()` protocol, and where replica engines will fit (~0.8K).
2. `app/main.py` - middleware order and engine/facade wiring (~0.6K).
3. `modules/partner/adapters/routes.py` - directory search and provider paths (~0.5K).
4. `modules/care/adapters/routes.py` - care-case list and detail paths (~0.4K).
5. `app/main.py` patient profile route (`/v1/me/profile`) (~0.3K).
6. `tests/unit/test_gateway.py` - probe-route and middleware test prior art (~0.7K).
7. `tests/integration/conftest.py` - integration fixtures (~0.4K).

## Do NOT read

- Full route modules; unrelated modules; frontend; `docs/archive/`; the outbox dispatcher.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:backend` - green after #813.
- `npm run typecheck:backend` - green after #813.
- Full `npm run typecheck` has a pre-existing frontend declaration failure unrelated to ARCH-P1.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:backend` - allowlist predicate table, router selection, cooldown, fallback, context reset.
- `npm run test:integration` - replica vs primary selection through a probe route. Do not treat a skip as a pass.
- `npm run typecheck:backend`.

## Handoff notes

- Eligibility is an allowlist, never a default. The CP denylist is a guard applied inside the allowlist so a future allowlist edit cannot route a critical path.
- Doctor patients list/detail, doctor cases list, intake review queue, and all consent/audit/prescription reads are deliberately absent: they write audit or egress rows, or are critical reads.
- Replica selection is request-scoped. Reset it in a `finally` block so an exception cannot leak a replica choice into the next request on the same task.
- Round-robin healthy replicas; mark a failed engine unhealthy for the cooldown and skip it. If none is healthy, use the primary. Never retry a failure that happened after a transaction started.
- `READ_REPLICA_LAG_TOLERANCE_MS` is validated but not enforced; record it for the later replica-health stage.



