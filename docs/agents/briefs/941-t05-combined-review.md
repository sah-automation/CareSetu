# Brief - 941 T05 Frontend: combined review of AI & LLM settings reskin tickets via /code-review

**Ticket:** #941 · **Parent:** #936 · **Refreshed:** 2026-11-17
**Reading surface:** ~3K tokens (budget 10K) - within budget

## Scope

Review all #936 sub-ticket implementations combined via /code-review and fix any bug found. Mirroring the existing #935 review ticket for the prior batch (#929-#935). Verifies the full AI & LLM settings section lands green end to end: envelope fix (#937), i18n (#938), single-save form (#939), tests (#940).

Acceptance criteria (verbatim from ticket):

- [ ] /code-review run across tickets #937–#940 of this feature
- [ ] Any bugs found fixed
- [ ] npm run test:unit:frontend green on the combined tree
- [ ] npm run lint and npm run typecheck green

**Blocked by:** #940 (tests complete, so all four implementation tickets are done)

## Read-list (in order)

1. The four #936 sub-tickets (#937, #938, #939, #940) and their implemented diffs. (~2K)
2. code-review skill invocation (standards + spec review axes). (~0.5K)
3. Prior review ticket #935 as the mirror template for the prior batch (#929-#935). (~0.5K)

## Do NOT read

- Backend code, unrelated features, docs/archive.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend` passes on the current tree; all four #936 sub-tickets implemented.

## Done-verify (acceptance criteria → commands)

- `/code-review` across #937–#940 complete; bugs fixed; `npm run test:unit:frontend`, `npm run lint`, `npm run typecheck` green on the combined tree.

## Handoff notes

- This ticket exists because the user approved ticket 5 (combined review). It runs after all four implementation tickets land.
- Green is promised on the combined tree (all four sub-tickets merged), mirroring how #935 reviewed #929-#935 together.



