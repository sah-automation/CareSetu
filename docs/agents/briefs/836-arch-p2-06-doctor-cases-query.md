# Brief - #836 ARCH-P2 doctor care cases on useQuery

**Ticket:** #836 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~8K tokens (budget 10K) - within budget

## Scope

The doctor cases index and the dashboard cases section share one useQuery with a 1 minute stale time. The key includes doctor identity and any selected status filter. The review queue stays on its own read path and is not migrated here. One failed read must not blank the other. Cached cases paint first.

Acceptance criteria:

- [ ] Both surfaces share one key and dedupe a concurrent read.
- [ ] The review queue remains independent and still renders when cases fail.
- [ ] Cached cases paint first and refresh in the background.
- [ ] Loading, error, and retry stay local to each read.
- [ ] Focused doctor case tests pass.

## Read-list (in order)

1. Doctor cases index page - `load`, `loadStatus`, error banner, skeleton, empty state, and `DoctorCaseCard` render (~2K).
2. Doctor dashboard cases section - `loadCases`, its effect, the open-cases render, and the nearby review queue read (~2.5K, read those regions only).
3. `listDoctorCases` and `DoctorCasesListView` - the endpoint takes no query parameters (~1K).
4. `fetchReviewQueue` and `ReviewQueueItem` - the independent read path (~0.5K).
5. Doctor case tests - loading, empty, error, retry, and language groups (~2K, read those groups only).
6. Query client from #828 and auth context for doctor identity (~0.5K).

## Do NOT read

- The case workspace, the review workspace, or the backend care cache.
- `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend`
- `npm run typecheck:frontend`

## Done-verify (acceptance criteria to commands)

- Focused doctor tests, then `npm run test:unit:frontend`.
- `npm run typecheck:frontend`.

## Handoff notes

- Key shape: `["doctor", "cases", doctorId, statusFilter]`. `listDoctorCases` takes no parameters, so use a stable value such as `"all"` when the surface has no filter. Both the index and the dashboard must use the same key so a concurrent read dedupes.
- Stale time is 1 minute. Keep the baseline retained time.
- The review queue is a separate read. Give it its own key or leave it effect-based. A cases failure must not blank the queue, and a queue failure must not blank the cases.
- Replace only the cases read. The dashboard has other reads; do not migrate them here.
- Keep the local skeleton, error banner, retry callback, empty state, and card render unchanged.
- Ticket #843 wires invalidation after review finalization and stage changes.



