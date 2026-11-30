# Brief - 819 Doctor care-cases cache

**Ticket:** #819 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~3.5K tokens (budget 10K) - within budget

## Scope

A doctor care-cases cache built on the shared cache helper. Key the list by doctor identity and the detail by doctor plus case identity; TTL from `CARE_CASES_CACHE_TTL_SECONDS`. Invalidate best-effort on every care-case mutation and from the care outbox consumer when a case is born or changes stage. A missed invalidation is bounded by the TTL. The payload contains identifiers, stage, timestamps, and close metadata, not clinical text, so it is not gated by the PHI flag.

Acceptance criteria (verbatim):

- [ ] Doctor care-case list and detail reads are served from Redis on a hit and recomputed on a miss.
- [ ] The list key is per doctor; the detail key is per doctor plus case.
- [ ] Every care-case mutation invalidates the relevant keys best-effort.
- [ ] The care outbox consumer invalidates when a case is born or changes stage.
- [ ] The cache is available whenever Redis is configured and is not gated by `PHI_CACHE_ENABLED`.
- [ ] Unit tests cover hit, miss, invalidation, mutation paths, and malformed payload.
- [ ] An integration test proves the second read avoids SQL and invalidation restores a fresh read.

## Read-list (in order)

1. `app/cache.py` from #816 - namespace, get/set/invalidate, metrics (~0.8K).
2. `modules/care/case_facade.py` - `list_doctor_cases`, `get_case`, and the mutation methods that must invalidate (~0.9K).
3. `modules/care/outbox.py` and `modules/care/adapters/__init__.py` - case birth and stage handlers / `register_handlers` (~0.6K).
4. `modules/care/adapters/routes.py` - list and detail routes (~0.3K).
5. `tests/unit/test_directory_cache.py` - fake-Redis pattern (~0.5K).

## Do NOT read

- Prescription facade internals; intake AI pipeline; unrelated modules; frontend; `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:backend` - green after #816.
- `npm run typecheck:backend` - green after #816.
- Full `npm run typecheck` has a pre-existing frontend declaration failure unrelated to ARCH-P1.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:backend` - hit, miss, invalidation, mutation paths, malformed payload.
- `npm run test:integration` - second read avoids SQL, invalidation restores a fresh read. Do not treat a skip as a pass.
- `npm run typecheck:backend`.

## Handoff notes

- This cache is not PHI: identifiers, stage, timestamps, and close metadata only. It is available whenever Redis is configured.
- Keys: list by doctor identity; detail by doctor plus case identity.
- Invalidate best-effort on every care-case mutation and from the care outbox consumer when a case is born or changes stage. A missed invalidation is bounded by the TTL.
- Do not add clinical text or free-text fields to the cached payload.



