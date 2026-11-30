# Brief - 812 Shared Redis client for consent, directory, and later cache callers

**Ticket:** #812 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~3.5K tokens (budget 10K) - within budget

## Scope

One application-owned async Redis client shared by the existing consent and directory caches. Initialize it once at startup, ping it, log success or a non-fatal warning, and close it at shutdown. The consent and directory cache modules keep their public functions and behaviour, but their private global clients become delegates to the shared client. An absent or unreachable Redis still means SQL fallback, and an empty `REDIS_URL` creates no client.

Acceptance criteria (verbatim):

- [ ] A single shared async Redis client is initialized and pinged in the web app lifespan, and closed on shutdown.
- [ ] Consent and directory caches keep their public function signatures and tests, delegating to the shared client.
- [ ] Empty `REDIS_URL` creates no client; both caches keep their non-cache path.
- [ ] Unreachable Redis logs a non-fatal warning and leaves both caches on SQL fallback.
- [ ] No second Redis client is created for rate limiting or any other caller.
- [ ] Existing consent and directory cache unit tests pass unchanged.

## Read-list (in order)

1. `modules/consent/redis_cache.py` - `init_redis_client`, `close_redis_client`, `get_redis_client`, `get_cached_decision`, `set_cached_decision`, `invalidate_cached_decision`, `invalidate_all_for_patient`; note the miss-on-error behaviour (~0.9K).
2. `modules/partner/directory_cache.py` - the same init/close/get shape, namespace constant, serialization, and `record_cache_hit`/`record_cache_miss` usage (~0.9K).
3. `app/main.py` lifespan - where `init_redis_client` and `init_directory_redis_client` are called and where shutdown closes them (~0.4K).
4. `app/config.py` - the `redis_url` field and its `get_settings` line only (~0.2K).
5. `tests/unit/test_directory_cache.py` - fake-Redis pattern to reuse (~0.6K).
6. `tests/integration/test_directory_search_cache.py` - cache round-trip prior art (~0.5K).

## Do NOT read

- Full `config.py` or `main.py`; unrelated modules; frontend; `docs/archive/`.
- Any cache module outside consent and directory.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:backend` - green on 2026-11-01 (4309 passed, 2 skipped).
- `npm run typecheck:backend` - green on 2026-11-01.
- `npm run typecheck` (full) has a pre-existing frontend failure: missing declaration files for `lucide-react` and `tailwind-merge`. It is unrelated to ARCH-P1; do not fix it here.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:backend` - new shared-client tests plus existing consent/directory cache tests.
- `npm run test:integration` - directory cache round trip (skips only when PostgreSQL is unreachable).
- `npm run typecheck:backend`.

## Handoff notes

- Introduce one central client module (for example `app/redis.py`) with init/close/get accessors. Consent and directory keep their public function names; their private globals delegate.
- Empty URL means no client (`None`), not a disabled cache flag.
- An unreachable Redis must log a non-fatal warning and leave both caches on SQL fallback, exactly as today.
- Rate limiting will reuse this client in #815; do not create a second client.



