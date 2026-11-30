# Brief - #934 AI settings reskin: accessibility, responsive, read-only, Hindi, and e2e

**Ticket:** #934 - **Parent:** #928 - **Published:** 2026-11-16
**Reading surface:** the post-reskin AI section component, both `operatorSettings.ai` dictionary groups, the operator settings e2e spec, and the blueprint's cross-cutting patterns

## Scope

The reskin's cross-cutting closeout: visible labels associated with every control, `role="alert"` kept on error text, native keyboard operability, focus/hover following existing patterns. Blocks stack full-width on small screens, the models grid goes multi-column at the standard breakpoint, and the history table keeps its horizontal-scroll wrapper. Non-admin (read-only) rows are clearly labeled and control-free. All new section copy gains drafted Hindi translations under the dictionary's AI group, with a lightweight parity assertion so every new English key has a Hindi counterpart. The `/operator/settings` Playwright spec keeps its admin happy path and gains an assertion that the status band reflects saved values after reload. Every existing `data-testid` preserved verbatim; new ids follow `settings-*`.

- [ ] Visible labels tied to every control; `role="alert"` on error text; keyboard operable
- [ ] Mobile stacking, models-grid breakpoint, and history horizontal scroll verified
- [ ] Non-admin rows render labeled and control-free
- [ ] Every new English key has a Hindi counterpart; the parity assertion passes
- [ ] All existing data-testids preserved; new ids follow `settings-*`
- [ ] Playwright spec keeps the admin happy path and asserts the status band reflects saved values after reload

## Blocked by

- #929 - AI settings reskin: status band
- #930 - AI settings reskin: provider and credentials block
- #931 - AI settings reskin: models block grid
- #932 - AI settings reskin: pricing block
- #933 - AI settings reskin: states and history table

## Read-list (in order)

1. `apps/frontend/src/components/settings/AiSettingsSection.tsx` - the full render tree as reskin tickets 1-5 left it
2. `apps/frontend/src/lib/i18n/dictionaries.ts` - the English and Hindi `operatorSettings.ai` groups and the `OperatorSettingsStrings` type
3. `tests/e2e/operator-settings-ai-llm.spec.ts` - the existing admin happy path to extend
4. `docs/design/ui-blueprint.md` - the cross-cutting patterns section (accessibility, responsive)
5. `docs/research/ui-component-library.md` - only if touching bundle-sensitive primitives (should not be needed)

## Do NOT read

- The backend ops module or any API code (no behavior changes)
- `docs/archive/`, `prototype/`

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend`
- `npm run typecheck`

## Done-verify (acceptance criteria -> commands)

- `npm run test:unit:frontend`
- `npm run typecheck`
- `npm run test:e2e` (the operator settings spec)

## Handoff notes

- Hindi is drafted, not signed off (out of scope per spec); machine-assisted phrasing is a starting point.
- The parity assertion is deliberately lightweight: every new English key must have a Hindi counterpart, keys with arguments keep the same shape in both languages.
- The e2e spec is serial-mode with a 6-minute timeout; keep that shape.
- Link the brief from ticket #934 and apply `ready-for-agent` once done.



