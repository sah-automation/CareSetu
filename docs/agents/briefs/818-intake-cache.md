# Brief — 818 Patient intake detail and pre-summary cache (PHI-gated)

**Ticket:** #818 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~3.5K tokens (budget 10K) — within budget

## Scope

A patient intake cache built on the shared cache helper, covering the patient intake detail read and the patient pre-summary read. Key by patient identity and intake identity; TTL from `INTAKE_CACHE_TTL_SECONDS`. Invalidate on intake submission, status changes, pre-summary creation, patient edits, and doctor review finalisation. Do not cache the doctor review queue in this phase. The cache is enabled only when Redis is configured and `PHI_CACHE_ENABLED=true`.

Acceptance criteria (verbatim):

- [ ] Patient intake detail and patient pre-summary reads are served from Redis on a hit and recomputed on a miss.
- [ ] The cache is inert unless Redis is configured and `PHI_CACHE_ENABLED=true`.
- [ ] Submission, status change, pre-summary creation, patient edits, and doctor review finalisation invalidate the relevant entries.
- [ ] The doctor review queue is not cached.
- [ ] Unit tests cover hit, miss, invalidation, PHI gate off, and malformed payload.
- [ ] An integration test proves the second read avoids SQL and invalidation restores a fresh read.

## Read-list (in order)

1. `app/cache.py` from #816 — namespace, get/set/invalidate, PHI gate, metrics (~0.8K).
2. `modules/intake/facade.py` — `get_intake`, `get_pre_summary`, `submit_intake`, `save_patient_pre_summary_edits`, `mark_pre_summary_reviewed` (~0.9K).
3. `modules/intake/adapters/routes.py` — patient detail and pre-summary routes (~0.4K).
4. `tests/unit/test_directory_cache.py` — fake-Redis pattern (~0.5K).
5. `tests/integration/test_intake_closed_loop.py` — intake integration prior art (~0.5K).

## Do NOT read

- Doctor review queue internals; AI pipeline internals; unrelated modules; frontend; `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:backend` — green after #816.
- `npm run typecheck:backend` — green after #816.
- Full `npm run typecheck` has a pre-existing frontend declaration failure unrelated to ARCH-P1.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:backend` — hit, miss, invalidation, PHI gate off, malformed payload.
- `npm run test:integration` — second read avoids SQL, invalidation restores a fresh read. Do not treat a skip as a pass.
- `npm run typecheck:backend`.

## Handoff notes

- The intake cache is PHI. It must do nothing unless Redis is configured and `PHI_CACHE_ENABLED=true`.
- Cover the patient intake detail and patient pre-summary reads only. The doctor review queue is explicitly out of scope.
- Invalidate on submission, status changes, pre-summary creation, patient edits, and doctor review finalisation.
- Do not log transcripts, pre-summary text, or patient identifiers.



