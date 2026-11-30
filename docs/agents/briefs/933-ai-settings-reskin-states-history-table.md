# Brief - #933 AI settings reskin: states and history table

**Ticket:** #933 - **Parent:** #928 - **Published:** 2026-11-16
**Reading surface:** the AI section component's load/error/empty branches and history table, the skeleton/empty-state primitives, and the `operatorSettings.ai` i18n group

## Scope

Give the section its aligned states and history treatment: skeleton placeholders while loading (no layout jump when data arrives), the existing empty-state component for an empty provider catalog, per-card error banners in the established danger-soft style when the catalog or settings fail to load (naming the degraded part), and the settings history table restyled within the same card frame with mono key cells and its horizontal-scroll wrapper intact.

- [ ] Skeleton placeholders while the section loads; no layout jump on data arrival
- [ ] Empty state renders when the provider catalog is empty
- [ ] Per-card error banner on catalog/settings load failure, naming the degraded part
- [ ] History table: card frame, mono key cells, horizontal-scroll wrapper intact
- [ ] Vitest covers catalog load, error, and empty states

## Blocked by

- #929 - AI settings reskin: status band
- #930 - AI settings reskin: provider and credentials block
- #931 - AI settings reskin: models block grid
- #932 - AI settings reskin: pricing block

## Read-list (in order)

1. `apps/frontend/src/components/settings/AiSettingsSection.tsx` - the loading/error/empty branches and the history table (only those portions)
2. `apps/frontend/src/components/ui/skeleton.tsx` - the skeleton primitive
3. `apps/frontend/src/components/layout/EmptyState.tsx` - the empty-state primitive (title, body, one next action)
4. `apps/frontend/src/lib/i18n/dictionaries.ts` - `operatorSettings.ai` error/history strings
5. `apps/frontend/src/components/settings/AiSettingsSection.test.tsx` - existing load-state cases

## Do NOT read

- The backend ops module or any API code (no behavior changes)
- `docs/archive/`, `prototype/`
- E2E specs (ticket 6 owns them)

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend`
- `npm run typecheck`

## Done-verify (acceptance criteria -> commands)

- `npm run test:unit:frontend`
- `npm run typecheck`

## Handoff notes

- Error banners use the token palette's danger-soft tones only; the brand saffron tone is never used for errors.
- Preserve every existing `data-testid` verbatim, including history-table ones.
- Link the brief from ticket #933 and apply `ready-for-agent` once done.



