# Brief - #835 ARCH-P2 patient intake status list on useQuery

**Ticket:** #835 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~8K tokens (budget 10K) - within budget

## Scope

The per-intake status surface reads intake detail and pre-summary through useQuery with a 2 minute stale time. Keys include patient and intake identity plus the selected status filter. Cached data returns first, refresh runs in the background, and the existing polling, local error banner, and retry remain. Status rows and pre-summary links render from query data.

Acceptance criteria:

- [ ] Cached intake status renders on return and refreshes in the background.
- [ ] Status rows and pre-summary links come from query data.
- [ ] Existing polling and missing pre-summary handling remain.
- [ ] Error and retry stay local to the surface.
- [ ] Focused status tests pass.

## Read-list (in order)

1. Intake status page - `load`, `applyPreSummary`, the initial effect, `handleRefresh`, the polling effect, and the loading/error/status branches (~3K).
2. `fetchIntake` and `fetchPreSummary` helpers with `IntakeDetailView` and `PreSummaryView` (~1K).
3. Status polling constants and the missing pre-summary error code (~0.5K).
4. Status page tests - the status list, refresh, continue, re-record, and failure groups (~2.5K, read those groups only).
5. Query client from #828 and auth context for patient identity (~0.5K).

## Do NOT read

- The intake composer, doctor review, or backend code.
- `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend`
- `npm run typecheck:frontend`

## Done-verify (acceptance criteria to commands)

- Focused status tests, then `npm run test:unit:frontend`.
- `npm run typecheck:frontend`.

## Handoff notes

- Use two queries: `["intake", identityId, intakeId]` for detail and `["intake", identityId, intakeId, "pre-summary"]` for the pre-summary. Include the patient identity when the auth context provides it; the intake id alone is not enough to prevent cross-session reuse.
- Stale time is 2 minutes. Keep the baseline retained time.
- Preserve polling. Use the existing interval constant and `refetchInterval`, and stop polling in terminal states where the current effect already stops. Do not add a second polling loop.
- Keep the missing pre-summary path: `INTAKE_NOT_FOUND` remains a normal "no draft yet" state, not a surface failure.
- Keep `handleRefresh` as a query refetch. Keep the local error banner and retry callback.
- Status rows and pre-summary links must come from query data. Do not fetch the same data again in a render body.
- Do not migrate the pre-summary page or the composer here. Ticket #842 wires their mutations.



