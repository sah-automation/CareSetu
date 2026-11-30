# Brief - #828 ARCH-P2 query client foundation

**Ticket:** #828 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~4K tokens (budget 10K) - within budget

## Scope

One configured TanStack Query client shared by every route, so components stop inventing retry, cache, and focus behavior. Add the TanStack Query package at a version compatible with React 19, create the client with the phase baseline, and provide it at the root layout without changing authentication behavior. This is a prefactor ticket. It does not migrate any surface.

Acceptance criteria:

- [ ] The root layout provides one query client to every route, and the authentication provider order and behavior are unchanged.
- [ ] Baseline defaults are: data fresh for 30 seconds, retained for 5 minutes, no refetch on window focus, failed reads retry once, and refetch on reconnect.
- [ ] A component test observes the configured defaults through behavior, not by reading a private object.
- [ ] Only the TanStack Query package is added. No production devtools dependency is added.
- [ ] Existing frontend unit, typecheck, and lint gates pass.

## Read-list (in order)

1. Root layout and provider nesting (`LangProvider` outer, `AuthProvider` inner) - where the query provider goes and what order must not change (~0.3K).
2. Frontend package manifest - React 19, Next 16, test scripts, workspace install pattern (~0.2K).
3. Shared configuration module - existing constant pattern and test style (~0.2K).
4. App-shell construction test - provider-level render pattern and mocks (~1K, read the setup and render helpers only).
5. TanStack Query v5 client defaults for `staleTime`, `gcTime`, `retry`, `refetchOnWindowFocus`, and `refetchOnReconnect` (~0.5K).

## Do NOT read

- Backend code, the four surfaces this phase migrates, or `docs/archive/`.
- Do not read or migrate profile, intake, or doctor pages here.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend`
- `npm run typecheck:frontend`

Baseline note (2026-11-02): `npm run typecheck:frontend` passes. `npm run test:unit:frontend` currently fails to start because the local workspace install is missing transitive packages (for example `vite` and some `.mjs` files). Repair the install first and treat the startup failure as an environment issue, not a code regression.

## Done-verify (acceptance criteria to commands)

- `npm run test:unit:frontend` - includes the focused query-client test.
- `npm run typecheck:frontend`.

## Handoff notes

- Baseline defaults: `staleTime: 30_000`, `gcTime: 5 * 60_000`, `refetchOnWindowFocus: false`, `retry: 1`, `refetchOnReconnect: true`.
- Create the client in a module that tests can import, not inline in a render body. Use a client provider component if React 19 development double-render would otherwise create two clients.
- Keep `LangProvider` and `AuthProvider` behavior unchanged. Put the query provider outside both so every route sees it, unless the auth provider specifically needs query context.
- Do not add `@tanstack/react-query-devtools`.
- Do not add token or refresh constants here. Ticket #837 owns them.
- The test should prove behavior (for example, a mounted query observes the defaults) rather than asserting a private client object where avoidable.



