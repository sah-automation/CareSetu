# Brief - 937 T01 Frontend: unwrap FastAPI detail envelope in parseErrorEnvelope

**Ticket:** #937 · **Parent:** #936 · **Refreshed:** 2026-11-17
**Reading surface:** ~2.5K tokens (budget 10K) - within budget

## Scope

parseErrorEnvelope in lib/api-errors.ts unwraps FastAPI's `detail` wrapper so a backend refusal (e.g. key-presence validation failure from #923) reaches ApiError.message instead of the generic "The API refused this value." Frontend-only change: `return json.detail ?? json;` when the body parses as JSON carrying a `detail` field. No backend changes.

Acceptance criteria (verbatim from ticket):

- [ ] parseErrorEnvelope returns json.detail ?? json when the body parses as JSON with a detail field
- [ ] The real backend refusal message surfaces as ApiError.message on a failed settings write
- [ ] Non-JSON / no-detail responses still fall back to the existing generic envelope
- [ ] Full frontend unit suite passes (no other request caller regresses)

**Blocked by:** None - can start immediately

## Read-list (in order)

1. `apps/frontend/src/lib/api-errors.ts` - `ErrorEnvelope`, `ApiError`, `parseErrorEnvelope` (the one function to change). (~0.8K)
2. Existing refusal-message assertions: `apps/frontend/src/components/settings/AiSettingsSection.test.tsx` and `apps/frontend/src/app/(operator)/operator/observability/settings/page.test.tsx` ("shows the API's refusal message for a failed write"). (~2K)
3. `ui-blueprint` §9.5 field-level error guidance (envelope.message flows into inline field errors under inputs). (~0.7K)

## Do NOT read

- Backend ops module or API contract (#923 stays as-is), settings writes validation logic, new settings keys, catalog/pricing changes, dark mode.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend` passes on the current tree (936 passed baseline).

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:frontend` green; add a unit test for parseErrorEnvelope detail unwrapping (detail present → message carried; detail absent → fallback; non-JSON → fallback envelope).

## Handoff notes

- The fix is shared by all frontend `request` callers, so the full frontend unit suite is the regression gate (called out in #936's Further Notes).
- `envelope.message` must carry the real reason; callers already read `error.message || ai.saveErrorExpected` for ApiError instances, so unwrapping `detail` is sufficient.



