# Brief - 940 T04 Frontend: tests for the single-save AI & LLM section

**Ticket:** #940 · **Parent:** #936 · **Refreshed:** 2026-11-17
**Reading surface:** ~5K tokens (budget 10K) - within budget

## Scope

Update vitest component/page suites and the e2e spec for the single-save section:

- Component test coverage: single save button present, no per-row save buttons, save-all calls writeSetting for each changed field, aggregate saved status, field-level inline error on failure, empty value blocked before API call, API refusal message displayed, read-only rows control-free.
- Page test: single save button assertions mirroring component behavior.
- E2E: admin happy path - switch provider/model, click single Save, assert Saved, reload, assert "Database override" source badge and band values; keep serial mode and 6-minute timeout.

Acceptance criteria (verbatim from ticket):

- [ ] AiSettingsSection.test.tsx updated for single-save behavior and field-level inline errors
- [ ] page.test.tsx updated for single save button assertions
- [ ] operator-settings-ai-llm.spec.ts e2e updated for single Save flow; existing per-row save testids updated/removed
- [ ] Full frontend unit suite green; e2e spec lint/typecheck clean

**Blocked by:** #939 (the single-save form under test)

## Read-list (in order)

1. `apps/frontend/src/components/settings/AiSettingsSection.test.tsx` - existing suite (~1.1K lines) to update for single save. (~4K)
2. `apps/frontend/src/app/(operator)/operator/observability/settings/page.test.tsx` - page-level assertions (~0.9K lines). (~1K)
3. `tests/e2e/operator-settings-ai-llm.spec.ts` - e2e happy path (~291 lines). (~1K)

## Do NOT read

- Backend, other settings sections, non-AI e2e specs.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend` passes on the current tree.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:frontend` green; e2e spec passes `lint`/`typecheck` (frontend).

## Handoff notes

- Good tests assert external behavior only (user-visible labels, button states, error text, API call args), not implementation details or CSS class names.
- The single save button replaces per-row `settings-ai-save-<key>` buttons; update any test/e2e references to those testids (#936 Further Notes).
- E2E keeps serial mode and 6-minute timeout; backend requires a live operator identity (bootstrap seed + TOTP) - skips if unreachable.



