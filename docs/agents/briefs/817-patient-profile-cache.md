# Brief — 817 Patient profile cache (PHI-gated)

**Ticket:** #817 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~3.5K tokens (budget 10K) — within budget

## Scope

A patient profile read cache built on the shared cache helper. Key by patient identity; the value is the profile or a typed "not set" marker; TTL from `PROFILE_CACHE_TTL_SECONDS`. Invalidate on profile save, photo update, and photo delete. Never read or write the cache when the caller supplies its own connection, because that transaction has different consistency needs. The cache is enabled only when Redis is configured and `PHI_CACHE_ENABLED=true`.

Acceptance criteria (verbatim):

- [ ] Profile reads are served from Redis on a hit and recomputed from SQL on a miss.
- [ ] The cache is inert unless Redis is configured and `PHI_CACHE_ENABLED=true`.
- [ ] Profile save, photo update, and photo delete invalidate the entry.
- [ ] A caller-supplied connection bypasses the cache.
- [ ] A "not set" profile is cached with a typed marker and does not become an error.
- [ ] Unit tests cover hit, miss, invalidation, PHI gate off, caller-connection bypass, and malformed payload.
- [ ] An integration test counts SQL executions through the facade: first call executes, second does not, invalidation causes a third.

## Read-list (in order)

1. `app/cache.py` from #816 — namespace, get/set/invalidate, PHI gate, metrics (~0.8K).
2. `modules/iam/facade.py` — `get_patient_profile`, `save_patient_profile`, `save_patient_photo`, `delete_patient_photo` (~0.8K).
3. `app/main.py` — patient profile route wiring and how the facade is built (~0.3K).
4. `tests/unit/test_directory_cache.py` — fake-Redis pattern (~0.5K).
5. `tests/integration/test_directory_search_cache.py` — SQL-execution counting prior art (~0.5K).

## Do NOT read

- Other IAM methods (auth, OTP, sessions, MFA); unrelated modules; frontend; `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:backend` — green after #816.
- `npm run typecheck:backend` — green after #816.
- Full `npm run typecheck` has a pre-existing frontend declaration failure unrelated to ARCH-P1.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:backend` — hit, miss, invalidation, PHI gate off, caller-connection bypass, malformed payload.
- `npm run test:integration` — SQL-execution cache-through test. Do not treat a skip as a pass.
- `npm run typecheck:backend`.

## Handoff notes

- The profile cache is PHI. It must do nothing unless Redis is configured and `PHI_CACHE_ENABLED=true`.
- A "not set" profile is a valid cached state: use a typed marker, not `None` as an error.
- A caller-supplied connection means the caller has its own transaction/consistency needs; bypass both read and write.
- Invalidate on save, photo update, and photo delete. Best-effort: a missed invalidation is bounded by the TTL.
- Do not log profile fields or identifiers.



