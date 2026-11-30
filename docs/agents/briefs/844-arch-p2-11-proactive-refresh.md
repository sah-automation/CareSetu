# Brief - #844 ARCH-P2 proactive refresh cycle

**Ticket:** #844 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~6K tokens (budget 10K) - within budget

## Scope

While a signed-in session exists, schedule a refresh at 80 percent of the token lifetime. On success, persist the rotated access token and refresh token in every existing storage location, then schedule the next refresh from the new lifetime. Stop and clear the timer on logout, unmount, and when no session exists. Use one timer per provider instance. Do not modify the presence-hint cookie, block rendering, or mutate query cache state.

Acceptance criteria:

- [ ] A refresh is scheduled at approximately 80 percent of the configured lifetime.
- [ ] Rotated access and refresh tokens are written to every existing storage location.
- [ ] The next cycle is scheduled from the new lifetime.
- [ ] Logout, unmount, and no-session states clear the timer.
- [ ] The presence-hint cookie is unchanged by proactive refresh.
- [ ] Focused auth tests pass with fake timers.

## Read-list (in order)

1. Auth provider lifecycle - where the session state is set on mount, login, resume, and logout (~2K).
2. Refresh endpoint and `attemptRefresh` from #837 - the shared refresh path to reuse (~1K).
3. Session storage helpers - `saveSession`, the JWT and refresh keys, and the presence-hint cookie helpers (~1K).
4. Shared token constants - `ACCESS_TOKEN_TTL_SECONDS` and `PROACTIVE_REFRESH_RATIO` (~0.3K).
5. Auth context tests - mount, refresh, logout, and resume groups (~2K, read those groups only).

## Do NOT read

- The mount retry changes from #837 beyond the shared helper, the query layer, or backend code.
- `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend`
- `npm run typecheck:frontend`

## Done-verify (acceptance criteria to commands)

- Focused auth tests, then `npm run test:unit:frontend`.
- `npm run typecheck:frontend`.

## Handoff notes

- Schedule one timer per provider instance when a signed-in session exists. Delay is `ACCESS_TOKEN_TTL_SECONDS * 1000 * PROACTIVE_REFRESH_RATIO`.
- Reuse the #837 refresh helper. Do not create a second retry implementation.
- On success, persist the rotated access and refresh tokens in every location the current code writes: the session object, the access JWT key, and the refresh token key. Then schedule the next cycle from the new lifetime.
- Clear the timer on logout, unmount, and when no session exists. A timer must never fire after logout.
- Do not call the presence-hint cookie write or expire helpers from proactive refresh. It keeps its own 30 day lifetime.
- Do not block rendering and do not mutate query cache state. A successful refresh simply gives later requests a new bearer token.
- Tolerate benign races across tabs; do not add a cross-tab lock. One timer per provider instance is the contract.
- Use fake timers in tests. Assert the refresh timing, the token persistence, the next schedule, and cleanup on logout. Assert the hint cookie value is unchanged.
- Do not log tokens, phone numbers, or patient identifiers.



