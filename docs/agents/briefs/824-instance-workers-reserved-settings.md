# Brief - 824 Instance identity, worker count, and reserved scale settings

**Ticket:** #824 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~3.5K tokens (budget 10K) - within budget

## Scope

Process identity, worker-count plumbing, and reserved scale settings. Generate a UUID at process start when `INSTANCE_ID` is empty, store it on application state, and log it once with the environment and region; never put it in responses. `UVICORN_WORKERS` is validated and consumed by the deployment start command with a default of 1; boot fails when the in-process dispatcher is enabled with more than one worker. Add the dispatcher, sharding, and multi-region settings now, validate them, and leave them inert. Update the Render start command to template the worker count with a default of 1; do not change the worker service.

Acceptance criteria (verbatim):

- [ ] `INSTANCE_ID` defaults to empty and a UUID is generated at process start, stored on app state, and logged once with environment and region.
- [ ] `UVICORN_WORKERS` is at least 1; in-process dispatcher plus more than one worker fails boot with a clear message.
- [ ] The Render web start command uses the worker count with a default of 1.
- [ ] `DISPATCHER_MODE`, `DISPATCHER_CLAIM_TIMEOUT_SECONDS`, `DISPATCHER_POLL_INTERVAL_SECONDS`, `DISPATCHER_BATCH_SIZE`, `SHARDING_ENABLED`, `SHARD_KEY`, `SHARD_COUNT`, `MULTI_REGION_ENABLED`, `REGION`, and `CROSS_REGION_REPLICATION` are accepted and validated.
- [ ] Reserved settings change no dispatcher, query-routing, or region-selection behaviour.
- [ ] Settings tests cover every default, valid boundary, and validation failure.

## Read-list (in order)

1. `app/config.py` - `Settings` fields, `__post_init__`, `get_settings`, env helpers (~1.1K).
2. `app/main.py` - lifespan and `app.state` assignment (~0.5K).
3. `render.yaml` - `startCommand` and the in-process dispatcher comment (~0.5K).
4. `tests/unit/test_observability_settings.py` - settings-test pattern (~0.6K).

## Do NOT read

- Worker dispatcher internals; outbox poll loop; unrelated modules; frontend; `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:backend` - green on 2026-11-01 (4309 passed, 2 skipped).
- `npm run typecheck:backend` - green on 2026-11-01.
- Full `npm run typecheck` has a pre-existing frontend declaration failure unrelated to ARCH-P1.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:backend` - identity generation/logging, worker validation, reserved settings defaults and failures.
- `npm run typecheck:backend`.

## Handoff notes

- Generate the UUID once at process start when `INSTANCE_ID` is empty. Store it on app state and log it once with environment and region. Never expose it in responses.
- `UVICORN_WORKERS` is consumed by the deployment start command, not by the app runtime. The Render web start command templates it with a default of 1; do not change the worker service.
- Boot fails when the in-process dispatcher is enabled with more than one worker, because that would create more than one poll loop.
- The dispatcher, sharding, and multi-region settings are reserved: accept and validate them, but change no dispatcher behaviour, query routing, or region selection.
- Validation: `DISPATCHER_MODE` is one of `inprocess`/`standalone`/`coordinated`; claim timeout, poll interval, and batch size are positive; `SHARD_COUNT >= 1`; `SHARD_KEY` required when sharding is enabled; `REGION` required when multi-region or cross-region replication is enabled.



