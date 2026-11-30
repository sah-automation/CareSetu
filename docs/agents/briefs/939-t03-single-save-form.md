# Brief - 939 T03 Frontend: single Save changes form in the AI & LLM settings section

**Ticket:** #939 · **Parent:** #936 · **Refreshed:** 2026-11-17
**Reading surface:** ~6K tokens (budget 10K) - within budget

## Scope

Rework the AI & LLM settings section into a single-save form:

- One primary "Save changes" button at the bottom of the section (above the history table). Clicking it saves every field whose draft differs from the effective value, sequentially, stopping on the first error. Show aggregate saving/saved/error state plus field-level inline errors under the failing field.
- Remove all per-row Save buttons and per-row save/status slots from AiFieldRow (keep the source badge; keep inline field errors).
- Remove bg-input from selects and inputs → default white background with border border-hairline.
- Place the provider select and API key input side by side in one row; make the API key input wider.
- Remove the Base URL pill from AiStatusBand and from the provider block.
- Remove the leftover #933 comment.
- Preserve all existing data-testids verbatim where the element still exists; new ids follow settings-\*.
- Read-only rows remain control-free.

Acceptance criteria (verbatim from ticket):

- [ ] Single "Save changes" button present; no per-row save buttons remain
- [ ] Save-all calls writeSetting for each changed field sequentially, stopping on first error
- [ ] Aggregate saving/saved/error banner above the button
- [ ] Field-level inline errors render under each failing input
- [ ] Empty value blocked before API call; API refusal message displayed
- [ ] Selects/inputs on white background (bg-input removed); provider select + API key input side by side
- [ ] Base URL pill removed from status band and provider block; leftover #933 comment gone
- [ ] Read-only rows control-free; existing data-testids preserved; new ones settings-\*

**Blocked by:** #937 (real refusal messages via envelope fix), #938 (button labels)

## Read-list (in order)

1. `apps/frontend/src/components/settings/AiSettingsSection.tsx` - AiSettingsSection, AiFieldRow, AiStatusBand, handleSave/handleSaveApiKey, draft/save state, render tree (~1.2K lines). (~6K)
2. `apps/frontend/src/lib/api-errors.ts` - parseErrorEnvelope (fixed in #937; consumed here for ApiError.message). (~0.8K)
3. `apps/frontend/src/lib/i18n/dictionaries.ts` - operatorSettings.ai en + hi (labels added in #938; consumed here). (~1.5K)
4. `ui-blueprint` §9.5 field-level errors + mutation pattern for pending/disabled button state. (~0.7K)

## Do NOT read

- Backend ops module/API contract (#923 stays as-is), new settings keys, catalog/pricing rule changes, dark mode/theme beyond white field background, other settings sections.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend` passes on the current tree (existing AiSettingsSection + page suites green).

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:frontend` green; existing per-row save testids (`settings-ai-save-<key>`, `settings-ai-save-status-<key>`, `settings-ai-save-error-<key>`) removed or repurposed per ticket #936 Further Notes; full frontend suite green.

## Handoff notes

- Save strategy: sequential per-field writeSetting calls for fields whose draft differs from current, stopping on first error; aggregate saving/saved/error banner above the button; field-level errors inline under each failing input (ui-blueprint §9.5).
- Button disabled + "Saving…" pending state during flight (ui-blueprint mutation pattern); Idempotency-Key header already sent by writeSetting.
- Existing data-testids preserved where the element still exists; the single save button and new ids follow `settings-*`.
- The #933 leftover comment (`// #933: the history owns .....`) at the end of the render tree is removed.



