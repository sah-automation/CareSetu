# Brief — 821 Degraded mode: mock AI and skip optional jobs

**Ticket:** #821 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~3.5K tokens (budget 10K) — within budget

## Scope

Degraded mode, enabled by `DEGRADED_MODE=true`, sheds optional AI and telemetry cost while keeping correctness, security, audit, and alerting jobs running. The AI gateway factory returns the mock provider regardless of the configured provider and regardless of demo or development gating, with one startup warning naming degraded mode. The worker skips the LLM judge run and the HTTP-counter fold, but keeps the outbox dispatcher, intake pipeline, credential-expiry sweep, error-buffer drain, security detector, alert router, and alert drainer. Degraded mode does not disable module routers or circuit breakers.

Acceptance criteria (verbatim):

- [ ] With `DEGRADED_MODE=true`, the AI gateway factory returns the mock provider even when a real provider is configured and demo/development gating would otherwise allow it.
- [ ] One startup warning names degraded mode.
- [ ] The worker does not register the LLM judge run or the HTTP-counter fold in degraded mode.
- [ ] The worker still registers the outbox dispatcher, intake pipeline, credential-expiry sweep, error-buffer drain, security detector, alert router, and alert drainer.
- [ ] Degraded mode does not change module router inclusion or circuit-breaker enablement.
- [ ] Unit tests cover the AI factory selection and the registered job set in both modes.

## Read-list (in order)

1. `modules/intake/adapters/ai_provider_ext.py` — `build_ai_gateway` and the mock/real branch (~0.6K).
2. `worker/main.py` — `build_scheduler` and `run_worker_until_stopped` job registration (~1.2K).
3. `app/config.py` — `DEGRADED_MODE` from #816, plus the AI provider/demo gates (~0.5K).
4. `tests/unit/test_ai_gateway_mock.py` — AI factory test prior art (~0.4K).

## Do NOT read

- AI provider adapter internals beyond the factory; unrelated worker jobs; frontend; `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:backend` — green after #816.
- `npm run typecheck:backend` — green after #816.
- Full `npm run typecheck` has a pre-existing frontend declaration failure unrelated to ARCH-P1.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:backend` — degraded AI selection and scheduler job set in both modes.
- `npm run typecheck:backend`.

## Handoff notes

- `DEGRADED_MODE` is added by #816; this ticket consumes it. The cache TTL cap already lives in the shared cache helper.
- Degraded mode forces the mock AI provider regardless of configured provider and regardless of demo/development gating. Log one startup warning.
- The scheduler must skip only the LLM judge run and the HTTP-counter fold. Keep outbox dispatcher, intake pipeline, credential-expiry sweep, error-buffer drain, security detector, alert router, and alert drainer.
- Degraded mode does not touch module routers or circuit breakers; those are independent switches.
- Degraded mode is a static boot setting in this phase; no runtime toggling.



