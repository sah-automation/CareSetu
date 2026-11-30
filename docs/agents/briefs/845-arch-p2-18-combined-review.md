# Brief - #845 ARCH-P2 combined review and fix

**Ticket:** #845 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~8K tokens (budget 10K) - within budget

## Scope

Run the combined review over all ARCH-P2 implementation using the `/code-review` skill. Review the changes since the parent spec's implementation start along both axes: Standards and Spec. Fix any defects found. All backend, frontend, integration, typecheck, lint, and scan gates must pass.

Acceptance criteria:

- [ ] Combined review is complete with findings reported.
- [ ] Every confirmed defect is fixed.
- [ ] Backend and frontend unit tests pass.
- [ ] Integration tests pass where Postgres is available.
- [ ] Typecheck, lint, and scan gates pass.

## Read-list (in order)

1. Every ARCH-P2 ticket brief from #828 through #844 - the scope and handoff notes for each slice.
2. Every ARCH-P2 ticket closing comment - what changed and what was deferred.
3. Parent spec #827 - the full ARCH-P2 requirements and out-of-scope list.
4. The `/code-review` skill - the two-axis review process and reporting format.

## Do NOT read

- Unrelated phases, the archive, or the entire codebase. Use the changed-file set and the briefs to bound the review.
- `docs/archive/`.

## Baseline verify (must pass before the first edit)

- The full test, typecheck, lint, and scan gates on the combined branch.
- Integration tests where native Postgres is available.

Baseline note (2026-11-02): `npm run test:unit:backend` passed (4341 passed, 2 skipped); `npm run typecheck:backend` and `npm run typecheck:frontend` passed. `npm run test:unit:frontend` did not start because the local workspace install is missing transitive packages (for example `vite` and some `.mjs` files). This is an environment failure, not an ARCH-P2 regression. Repair the install before treating frontend unit results as a signal.

## Done-verify (acceptance criteria to commands)

- `npm run test:unit:backend`
- `npm run test:unit:frontend`
- `npm run test:integration` where Postgres is available
- `npm run typecheck`
- `npm run lint`
- `npm run scan`

## Handoff notes

- Run the review since the ARCH-P2 implementation start, not since the last ticket. Use the branch or merge-base that contains all ARCH-P2 commits.
- Review both axes: Standards (the repo's documented standards) and Spec (the parent issue and ticket acceptance criteria).
- Report findings before fixing. Fix confirmed defects only. Do not expand scope into Phase 1, Phase 3, or out-of-scope surfaces.
- Re-run every gate after the fixes. If a gate fails for a pre-existing reason, record it clearly and separate it from ARCH-P2 regressions.
- Do not close the parent issue #827 or modify its scope.



