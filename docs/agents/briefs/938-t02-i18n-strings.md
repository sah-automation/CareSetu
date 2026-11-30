# Brief - 938 T02 Frontend: i18n EN + HI strings for single save button

**Ticket:** #938 · **Parent:** #936 · **Refreshed:** 2026-11-17
**Reading surface:** ~2K tokens (budget 10K) - within budget

## Scope

Add EN + Hindi i18n keys for the single-save copy ("Save changes", "Saving…", "Saved") in the operatorSettings.ai dictionary, with Hindi parity for every new English key; argument-shaped keys keep the same shape. Dictionary-only, no component wiring yet.

Acceptance criteria (verbatim from ticket):

- [ ] New English key(s) for the single save button and its saving/saved states in STRINGS.en.operatorSettings.ai
- [ ] Hindi counterparts added to STRINGS.hi.operatorSettings.ai with matching argument shapes
- [ ] Existing keys untouched
- [ ] i18n dictionary tests pass

**Blocked by:** None - can start immediately

## Read-list (in order)

1. `apps/frontend/src/lib/i18n/dictionaries.ts` - `operatorSettings.ai` EN block (~L2732-2804) and HI block (~L5225-5297), plus `save`/`saving`/`saved` keys already present to mirror. (~1.5K)
2. `apps/frontend/src/lib/i18n/dictionaries.test.ts` - parity gate for EN/HI keys. (~0.5K)

## Do NOT read

- AiSettingsSection.tsx wiring (ticket #3), tests beyond dictionaries.test.ts, backend.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend` passes on the current tree.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:frontend` green (dictionary tests + any existing i18n parity assertions).

## Handoff notes

- Keys with arguments keep the same shape in en and hi (e.g. functions taking `count`).
- Component wiring of these keys happens in ticket #939; this ticket is dictionary-only.



