# Brief - #830 ARCH-P2 backend two-hour access token lifetime

**Ticket:** #830 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~4K tokens (budget 10K) - within budget

## Scope

Change the backend default access-token lifetime from 15 minutes to 2 hours, keep the JWT cookie max-age derived from the same setting, and allow deployment override. Existing 15 minute sessions expire normally. No schema change and no migration.

Acceptance criteria:

- [ ] The default access-token lifetime is 7200 seconds.
- [ ] The cookie max-age matches the configured token lifetime.
- [ ] Environment override is honored and documented in the example env file and deploy configuration.
- [ ] Existing sessions issued under the old lifetime expire normally.
- [ ] Settings and cookie tests pass, and no migration is required.

## Read-list (in order)

1. Settings token TTL field and validation - `gateway_access_token_ttl_seconds`, the `DEFAULT_ACCESS_TOKEN_TTL_SECONDS` constant, and env parsing for `GATEWAY_ACCESS_TOKEN_TTL_SECONDS` (~1K).
2. IAM JWT domain constant - `ACCESS_TOKEN_TTL_SECONDS` in the JWT module and how it is used as a default (~0.5K).
3. Session facade TTL wiring - the default parameter and where the TTL is stored and passed to token creation (~1K).
4. JWT cookie setter - `_set_jwt_cookie` and the `cookieset` call sites that pass `ttl_seconds` (~0.5K).
5. Example env file and render blueprint - where the other IAM and cache env vars are documented (~0.5K).
6. Existing settings and IAM cookie tests - the test style for defaults and env override (~1K).

## Do NOT read

- Frontend code, cache integration tests, or unrelated gateway behavior.
- Do not read `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:backend`
- `npm run typecheck:backend`

## Done-verify (acceptance criteria to commands)

- `npm run test:unit:backend` - focused settings and cookie tests plus the suite.
- `npm run typecheck:backend`.

## Handoff notes

- Change the default in both the settings constant and the IAM JWT constant, or make one derive from the other. The session facade's default parameter must not remain at 900.
- The cookie setter already takes `ttl_seconds`. Confirm every login and refresh path passes the configured TTL, not a hard-coded value.
- Keep `GATEWAY_ACCESS_TOKEN_TTL_SECONDS` as the override name because it matches the existing setting. Add it to the example env file and to the deploy blueprint if the blueprint lists comparable settings.
- Existing sessions need no migration. Their JWT `exp` claim is already fixed at issue time.
- Do not change authentication verification, CORS, or cookie safety attributes.
- A focused test should prove that a non-default env value changes both the JWT lifetime and the cookie max-age.



