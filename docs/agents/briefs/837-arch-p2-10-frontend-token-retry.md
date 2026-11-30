# Brief - #837 ARCH-P2 frontend token constants and bounded refresh retry

**Ticket:** #837 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~6K tokens (budget 10K) - within budget

## Scope

Add shared frontend configuration for a 7200 second access-token lifetime and a 0.8 proactive refresh ratio. Add an attemptRefresh helper with three attempts and increasing delays of 1, 2, and 3 seconds. Use it in both mount validation and resume-session. Exhausted retry clears the stored session, expires the presence-hint cookie, and redirects to login.

Acceptance criteria:

- [ ] Shared constants are exported and covered by tests.
- [ ] attemptRefresh performs three attempts with 1, 2, and 3 second delays.
- [ ] Mount validation and resume-session both use the same helper.
- [ ] Exhausted retry clears the session, expires the hint cookie, and redirects.
- [ ] The helper does not log identifiers, phone numbers, or tokens.
- [ ] Focused auth tests pass with fake timers.

## Read-list (in order)

1. Shared frontend configuration module - the existing `NEXT_PUBLIC_*` constant pattern and its test (~0.5K).
2. Auth provider mount validation and refresh path - `fetchRefresh`, token persistence, failure handling, and redirect (~2K).
3. `resumeSession` - the second `/v1/me` and refresh path that must reuse the helper (~1K).
4. Session storage helpers - `saveSession`, `clearSession`, `expireHintCookie`, and the storage keys (~1K).
5. Auth context tests - mount validation, refresh retry, refresh failure, and resume-session groups (~2K, read those groups only).

## Do NOT read

- The proactive timer from #844, the query layer, or backend code.
- `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend`
- `npm run typecheck:frontend`

## Done-verify (acceptance criteria to commands)

- Focused auth tests, then `npm run test:unit:frontend`.
- `npm run typecheck:frontend`.

## Handoff notes

- Add `ACCESS_TOKEN_TTL_SECONDS = 7200` and `PROACTIVE_REFRESH_RATIO = 0.8` to the shared config. They must match the backend value delivered by #830.
- `attemptRefresh` takes the refresh token and returns the rotated token pair or throws after exhaustion. Use three attempts with increasing waits of 1, 2, and 3 seconds between failed attempts.
- Use the helper from both mount validation and `resumeSession`. Do not keep two retry implementations.
- On exhaustion: `clearSession()`, `expireHintCookie()`, and redirect to `/login`. Clearing the session already removes the presence-hint cookie in the current helper; do not leave a half-authenticated state.
- On success, persist the rotated access and refresh tokens in every location the current code writes.
- Do not log tokens, phone numbers, patient identifiers, or response bodies.
- Tests must use fake timers so the delays are deterministic. Keep the existing tests' intent, updating only the retry count and timing expectations.



