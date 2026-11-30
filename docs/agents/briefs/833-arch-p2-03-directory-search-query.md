# Brief - #833 ARCH-P2 directory search on useQuery

**Ticket:** #833 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~8K tokens (budget 10K) - within budget

## Scope

The directory browse surface and the doctor, lab, and chemist variants read through useQuery with a 60 second stale time. The key includes committed search text, partner type, specialty, and the wider-area fallback. The URL remains the committed source of truth: changing a filter changes both the URL and the key, uncommitted typed text stays out of the key until submit, and deep links plus browser back and forward keep working. Loading, error, and retry stay local to the surface. Concurrent reads on one screen dedupe.

Acceptance criteria:

- [ ] First load and cached return behave correctly, including a background refresh.
- [ ] Committed filter changes update the URL and the query key.
- [ ] Uncommitted typed text does not issue a request.
- [ ] The wider-area fallback is part of the effective key.
- [ ] Local loading, error, and retry affordances remain.
- [ ] Concurrent reads dedupe.
- [ ] Directory surface tests are updated and pass.

## Read-list (in order)

1. `DirectoryBrowser` component - current effect, `useSearchParams` read, `commitFilters`, `selectType`, `selectSpecialty`, `submitSearch`, `retry`, and the loading/error/empty branches (~4K).
2. `searchDirectory` helper and `DirectorySearchQuery`/`DirectorySearchView` - the request inputs are `q`, `partnerType`, and `specialty`; `fell_back` is a response field (~1K).
3. Directory surface tests - the loading, URL-source-of-truth, preset, and error groups (~2.5K, read those groups only).
4. Query client from #828 - the provider and baseline defaults (~0.3K).

## Do NOT read

- Profile, intake, doctor console, or backend code.
- `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend`
- `npm run typecheck:frontend`

## Done-verify (acceptance criteria to commands)

- Focused directory tests, then `npm run test:unit:frontend`.
- `npm run typecheck:frontend`.

## Handoff notes

- Key shape: `["directory", "search", { q, partnerType, specialty }]` using the committed URL values. Do not include the uncommitted typed text.
- The existing helper does not send a location or fallback request parameter. Do not invent one. If the surface later exposes a committed location or fallback choice, include it in the key as well. The `fell_back` response still drives the "outside your area" label exactly as today.
- Keep the URL as the committed source. Chip and submit handlers continue to update the URL. The query input is derived from the URL values.
- Replace the effect cancellation flag with query cancellation. Do not issue a duplicate request when the key changes rapidly.
- Keep the local loading skeleton, error banner, retry button, empty state, and fallback banner. `retryNonce` can become a `refetch` call or be removed if the query's retry covers the same affordance.
- The doctor, lab, and chemist preset routes and the patient find route all use the same component. Do not fork the query logic per route.
- Concurrent reads of the same key must dedupe through the shared client.



