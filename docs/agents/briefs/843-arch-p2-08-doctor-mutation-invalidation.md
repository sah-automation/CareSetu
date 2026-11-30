# Brief - #843 ARCH-P2 invalidate case queries after review and stage changes

**Ticket:** #843 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~6K tokens (budget 10K) - within budget

## Scope

After doctor review finalization, consult-complete, prescription issue, or close-without-prescription, invalidate the affected case query keys. The review queue stays its own read path. A changed case leaves the open list promptly and the next read is fresh.

Acceptance criteria:

- [ ] Review finalization invalidates the affected case and queue reads.
- [ ] Consult-complete invalidates the affected case reads.
- [ ] Prescription issue and close-without-prescription invalidate the affected case reads.
- [ ] The review queue remains independently readable.
- [ ] Focused tests pass.

## Read-list (in order)

1. Review finalization helper - `reviewPreSummary` and the review workspace success path (~1.5K).
2. Care stage-change helpers - `markConsultComplete`, `approvePrescription`, and `closeCaseWithoutRx` (~1.5K).
3. Case workspace and review workspace - where each mutation succeeds and what refreshes today (~2K).
4. Query keys from #836 - the doctor cases key shape (~0.5K).
5. Query keys from #835 - the intake detail and pre-summary key shapes (~0.5K).

## Do NOT read

- Backend code, unrelated doctor dashboard reads, or `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend`
- `npm run typecheck:frontend`

## Done-verify (acceptance criteria to commands)

- Focused doctor tests, then `npm run test:unit:frontend`.
- `npm run typecheck:frontend`.

## Handoff notes

- On successful `reviewPreSummary`, invalidate the doctor cases key and the affected intake pre-summary and detail keys. The patient status surface may also be open in another tab, so the intake invalidation is part of this ticket.
- On successful `markConsultComplete`, `approvePrescription`, or `closeCaseWithoutRx`, invalidate the affected case detail and the doctor cases list. Use the `["doctor", "cases"]` prefix so every status-filter variant refreshes.
- The review queue is not migrated in this phase. Do not make it share the cases key. If a queue query exists by then, give it its own key and invalidate it only where the current behavior requires it.
- Use `queryClient.invalidateQueries`. Do not call the fetch helper again from the component body after the mutation.
- Keep the existing mutation error handling, banners, and navigation behavior.
- Do not invalidate directory, profile, or unrelated namespaces.
- A focused test can render the cases surface with a controlled client and mocked fetch and assert the next read after the mutation is fresh. Keep the assertion at the observable behavior seam.



