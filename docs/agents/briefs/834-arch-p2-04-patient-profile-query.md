# Brief - #834 ARCH-P2 patient profile on useQuery

**Ticket:** #834 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~8K tokens (budget 10K) - within budget

## Scope

The patient profile read goes through useQuery with a 5 minute stale time, including completion state derived from the same response. Cached data paints first while a background refresh runs. A successful profile save invalidates the read so the next view is fresh. Component-level loading, error, and retry behavior stays local.

Acceptance criteria:

- [ ] Profile settings render from a cached view on return without an empty flash.
- [ ] Background refresh does not reset the form or steal focus.
- [ ] Completion state is derived from the query response, not a second fetch.
- [ ] A successful save invalidates the profile read.
- [ ] Local save and read error affordances remain.
- [ ] Focused profile tests pass.

## Read-list (in order)

1. `ProfileProvider` and its inner read effect - session read, `getProfile`, draft fallback, server-wins merge, and the `hydrated` flag (~2K).
2. Profile save flow - `finishProfile`, `saveProfile`, and the save status notice (~1.5K).
3. Profile settings page completion derivation - `profileCompleteness`, `basicsComplete`, and `step1Errors` (~1K).
4. Profile page tests - the render and save groups (~2.5K, read the setup and save groups only).
5. Query client from #828 - provider and baseline defaults (~0.3K).

## Do NOT read

- Doctor profile, intake, or backend code.
- `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend`
- `npm run typecheck:frontend`

## Done-verify (acceptance criteria to commands)

- Focused profile tests, then `npm run test:unit:frontend`.
- `npm run typecheck:frontend`.

## Handoff notes

- Key shape: `["patient", "profile", identityId]`. Include the identity from the session so a different signed-in patient never reads another patient's cached row.
- Stale time is 5 minutes. Keep the baseline `gcTime` of 5 minutes so private data does not outlive the phase policy.
- Preserve the current hydration semantics: local draft fallback first, then the server row when present, and do not overwrite untouched user input on a background refresh. A background refresh must not reset the form or move focus.
- Derive completion state from the query response. Do not issue a second read for completeness.
- After `saveProfile` succeeds, invalidate the profile key. Do not manually refetch from the component body. Keep the existing save notice and error handling.
- The read result is `{ set, profile }`. Keep the typed "not set" behavior and the `photo_ref` handling unchanged.
- Keep the provider's public context contract stable so existing consumers do not change.
- Tests need a controlled query client wrapper; render the provider with the same helpers the existing profile tests use.



