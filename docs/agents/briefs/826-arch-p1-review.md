# Brief - 826 ARCH-P1 combined review and fix

**Ticket:** #826 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~7K tokens (budget 10K) - within budget

## Scope

A combined review of the whole ARCH-P1 implementation against issue #811 and this repository's documented standards, followed by fixes for any bug found. Run the `/code-review` skill over the full diff since the ARCH-P1 base, covering both axes: Standards (coding, API, error-handling, security, third-party, AI standards) and Spec (does the implementation match #811's decisions and acceptance criteria). Fix defects in place, then run the full verification suite. This ticket does not add new features or widen scope.

Acceptance criteria (verbatim):

- [ ] `/code-review` is run over the combined ARCH-P1 diff and reports Standards and Spec findings side by side.
- [ ] Every finding is either fixed or explicitly recorded as out of scope with a reason.
- [ ] `npm run test:unit:backend` passes.
- [ ] `npm run test:integration` passes or skips only when PostgreSQL is unreachable.
- [ ] `npm run typecheck` passes.
- [ ] `npm run lint` passes.
- [ ] The default configuration with no Redis and no replicas still behaves as before ARCH-P1.

## Read-list (in order)

1. Issue #811 - the parent spec, decisions, and acceptance criteria (~5K; the review's primary contract).
2. The combined ARCH-P1 diff from the base commit/branch (~1K at a summary level; open only the files a finding names).
3. `docs/standards/coding-standards.md`, `api-standards.md`, `error-handling-observability.md`, `security-phii-standards.md`, `third-party-integration-standards.md`, `ai-engineering-standards.md` (~1K total for the sections a finding touches).
4. Briefs for #812-#825 - the per-ticket contracts (~0.5K at a skim).

## Do NOT read

- `docs/archive/`; unrelated modules; frontend; the full implementation of modules no finding names.

## Baseline verify (must pass before the first edit)

- All ARCH-P1 tickets #812-#825 complete.
- `npm run test:unit:backend` - green.
- `npm run typecheck:backend` - green.
- Full `npm run typecheck` has a pre-existing frontend declaration failure (missing `lucide-react` and `tailwind-merge` declarations) that predates ARCH-P1. Record it, do not fix it here unless a finding names it.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:backend`.
- `npm run test:integration` - skips only when native PostgreSQL is unreachable.
- `npm run typecheck:backend`; full `npm run typecheck` with the pre-existing frontend failure noted.
- `npm run lint`.

## Handoff notes

- Review both axes: Standards and Spec. Report them side by side.
- The most important regression: a deployment with no Redis and no replicas behaves exactly as before ARCH-P1.
- Do not close or modify the parent issue #811.
- Every finding is either fixed or recorded as out of scope with a reason.
- This ticket fixes defects only; it does not add features or widen the spec.



