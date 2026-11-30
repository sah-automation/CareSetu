# Brief - 813 Database engine factory with pooling and engine-like protocol

**Ticket:** #813 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~4.5K tokens (budget 10K) - within budget

## Scope

A database engine factory that resolves the primary engine from settings. With pooling disabled it keeps today's no-pool behaviour; with `DB_POOL_ENABLED=true` it creates a bounded pool using `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_TIMEOUT`, and `DB_POOL_RECYCLE`, with pre-ping. Introduce a narrow structural protocol exposing the async `begin()` and `connect()` context managers, and type module facades against it so a router can satisfy the same seam later. The web app disposes the primary engine on shutdown. Worker, script, and test entry points keep constructing raw engines.

Acceptance criteria (verbatim):

- [ ] `DB_POOL_ENABLED`, `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_TIMEOUT`, `DB_POOL_RECYCLE` are added with the specified defaults and boot validation.
- [ ] The factory returns a no-pool engine when pooling is disabled, and a bounded pooled engine with pre-ping when enabled.
- [ ] Facades accept the narrow `begin()`/`connect()` protocol instead of `AsyncEngine` directly.
- [ ] The web app builds its primary engine through the factory and disposes it on shutdown.
- [ ] Integration tests prove both the pooled and no-pool engines serve a query.
- [ ] Existing unit and integration suites pass with default settings.

## Read-list (in order)

1. `app/main.py` - engine creation (`create_async_engine(..., poolclass=NullPool)`), lifespan, facade construction, and shutdown (~0.9K).
2. `app/config.py` - `Settings` fields, `__post_init__`, `get_settings`, `_env_bool`/`_env_int`/`_env_float` (~1.2K).
3. Facade constructors only: `modules/iam/facade.py`, `modules/consent/facade.py`, `modules/care/case_facade.py` - how `self._engine` is stored and used (~0.6K).
4. `tests/integration/conftest.py` - engine, migrated-schema, and clean-tables fixtures (~0.6K).
5. `tests/unit/test_observability_settings.py` - settings-test pattern for defaults, env parsing, and validation (~0.6K).

## Do NOT read

- Full facade bodies; worker/script engine construction; unrelated modules; frontend; `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:backend` - green on 2026-11-01 (4309 passed, 2 skipped).
- `npm run test:integration` - skips when native PostgreSQL is unreachable.
- `npm run typecheck:backend` - green on 2026-11-01.
- Full `npm run typecheck` has a pre-existing frontend declaration failure unrelated to ARCH-P1.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:backend` - new settings and factory tests.
- `npm run test:integration` - pooled and no-pool engines serve a query. Do not treat a skip as a pass for these tests.
- `npm run typecheck:backend`.

## Handoff notes

- Default path must stay `poolclass=NullPool` so local development and the free-tier deployment do not change.
- Pooled path uses the four pool settings, pre-ping, and the configured recycle time. Validation: size >= 1, overflow/recycle >= 0, timeout > 0.
- The protocol is intentionally narrow: async `begin()` and `connect()` only. Do not add a production-only seam.
- Disposal belongs to the web app lifespan; workers, scripts, and tests keep their own engines.
- #814 will add replica engines and the router; leave room for a list of engines from the factory.



