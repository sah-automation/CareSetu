# Brief - #935 Combined review of AI & LLM reskin tickets via /code-review

**Ticket:** #935 - **Parent:** #928 - **Published:** 2026-11-16
**Reading surface:** the combined reskin diff plus the standards, reviewed with sub-agents (closeout exception to the slice budget)

## Scope

A combined review of everything the AI & LLM reskin tickets (#929-#934) shipped, run with the /code-review skill along two axes: Standards (coding, API, security/PHI, error-handling, AI-engineering standards) and Spec (issue #928's requirements and decisions), covering the changes since the work began. Any bug or gap found is fixed in this ticket.

- [ ] /code-review run over the combined diff; findings triaged
- [ ] All confirmed bugs/gaps fixed with regression tests
- [ ] Full frontend harness green: `npm run lint`, `npm run typecheck`, `npm run test:unit:frontend`, `npm run test:e2e`

## Blocked by

- #929 - AI settings reskin: status band
- #930 - AI settings reskin: provider and credentials block
- #931 - AI settings reskin: models block grid
- #932 - AI settings reskin: pricing block
- #933 - AI settings reskin: states and history table
- #934 - AI settings reskin: accessibility, responsive, read-only, Hindi, and e2e

## Read-list (in order)

1. The /code-review skill instructions and the standards docs it names
2. Issue #928 - the spec both review axes check against
3. The briefs of tickets #929-#934 for each ticket's scope boundary

## Do NOT read

- `docs/archive/`
- `prototype/`

## Baseline verify (must pass before the first edit)

- `npm run lint`
- `npm run typecheck`

## Done-verify (acceptance criteria -> commands)

- `npm run lint`
- `npm run typecheck`
- `npm run test:unit:frontend`
- `npm run test:e2e`

## Handoff notes

- Use the code-review skill, not ad hoc review.
- Fix findings before declaring done.
- Special attention: zero behavior change (no settings write, validation, or API change slipped in), every original `data-testid` preserved verbatim, no key material rendered anywhere, brand saffron never used for errors or warnings, Hindi parity intact.
- Link the brief from ticket #935 and apply `ready-for-agent` once done.



