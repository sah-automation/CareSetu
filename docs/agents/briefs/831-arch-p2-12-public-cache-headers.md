# Brief - #831 ARCH-P2 public-route edge cache headers

**Ticket:** #831 . **Parent:** #827 . **Refreshed:** 2026-11-02
**Reading surface:** ~4K tokens (budget 10K) - within budget

## Scope

Add cache headers for exactly the home page, the directory page, and the doctor, lab, and chemist landing routes. Use `public, s-maxage=3600, stale-while-revalidate=86400`. Keep the existing security headers, including no-sniff and report-only CSP. Do not infer a cache policy for any other route, and do not cache authenticated or protected routes.

Acceptance criteria:

- [ ] Exactly the five public routes carry the cache header.
- [ ] The header value is exact: `public, s-maxage=3600, stale-while-revalidate=86400`.
- [ ] Existing security headers remain on those routes.
- [ ] Protected and authenticated routes carry no cache policy from this change.
- [ ] A header test passes.

## Read-list (in order)

1. Next.js headers configuration - the existing `headers()` entry for `/(.*)` and the `securityHeaders` array (~1K).
2. Vercel configuration - any existing header rules that could overlap or override (~0.3K).
3. The five public route pages - `page` components for home, directory, doctors, labs, and chemists (~1K, read route declarations only).
4. Existing CSP and security header tests - how the current config is asserted (~1K).

## Do NOT read

- Backend security-header middleware unless alignment is required.
- Authenticated route pages, patient, doctor, intake, case, profile, or consent surfaces.
- `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:frontend`
- `npm run typecheck:frontend`

## Done-verify (acceptance criteria to commands)

- A focused header test, plus `npm run test:unit:frontend`.
- `npm run typecheck:frontend`.

## Handoff notes

- Add a separate `headers()` entry per exact source: `/`, `/directory`, `/doctors`, `/labs`, and `/chemists`. Do not use a broad prefix that catches child routes.
- Keep the existing `/(.*)` security entry. The cache policy is additive, never a replacement for `X-Content-Type-Options` or report-only CSP.
- If a focused test cannot inspect the emitted response, export a pure header-builder or import the config and match the sources. Assert both presence on the five routes and absence on a protected route such as `/patient`.
- Next may add its own `Cache-Control` for dynamic pages. Verify the final behavior and, if the framework overrides the config header, use the additive Vercel header rule for the same exact paths while preserving CSP. Do not weaken security headers to make caching work.
- Do not add a cache policy to any dynamic or authenticated route.



