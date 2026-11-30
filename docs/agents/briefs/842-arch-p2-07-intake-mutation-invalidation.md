# Brief - #842 ARCH-P2 invalidate intake queries after submit and patient edits

**Ticket:** #842 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~6K tokens (budget 10K) - within budget

## Scope

After a successful intake submission, re-record, or patient pre-summary edit, invalidate the affected intake and pre-summary query keys. Do not replace this with manual refetch calls from component bodies. The next status read reflects the change.

Acceptance criteria:

- [ ] Submitting an intake invalidates the affected status queries.
- [ ] Re-recording invalidates the affected status queries.
- [ ] Patient pre-summary edits invalidate the affected pre-summary and status queries.
- [ ] No duplicate fetch is issued from a component body after the mutation.
- [ ] Focused tests pass.

## Read-list (in order)

1. Intake mutation helpers - `submitIntake`, `reRecordIntake`, `savePatientEdits`, and their return shapes (~1.5K).
2. Composer submit and re-record flow - where the mutation succeeds and where the page navigates (~1.5K).
3. Pre-summary patient edit flow - where `savePatientEdits` succeeds (~1K).
4. Query keys from #835 - the intake detail and pre-summary key shapes (~0.5K).
5. Query client access pattern - `useQueryClient` and the existing surface tests (~1.5K).

## Do NOT read

- Doctor workflow invalidation or backend code.
- `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend`
- `npm run typecheck:frontend`

## Done-verify (acceptance criteria to commands)

- Focused intake tests, then `npm run test:unit:frontend`.
- `npm run typecheck:frontend`.

## Handoff notes

- On a successful `submitIntake`, invalidate the affected intake detail and pre-summary keys for the returned `intake_id`. Use the `["intake"]` prefix if the exact identity is not available in that context.
- On a successful `reRecordIntake`, invalidate the same keys for the returned `intake_id`.
- On a successful `savePatientEdits`, invalidate both the pre-summary key and the intake detail key. The status rows can depend on either.
- Use `queryClient.invalidateQueries`. Do not call the fetch helper again from the component body after the mutation.
- Keep the existing mutation error handling and user-visible notices. Do not change the request contract or idempotency keys.
- Do not invalidate unrelated query namespaces such as directory or doctor cases.
- A focused test can render the status surface with a controlled client and mocked fetch, perform the mutation, and assert the next status read is fresh. If a full render is too heavy, assert the invalidation call through a controlled client while keeping the test focused on observable behavior.



