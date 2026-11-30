# Brief - 822 Circuit-breaker bypass switch

**Ticket:** #822 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~5.5K tokens (budget 10K) - within budget

## Scope

A global circuit-breaker bypass controlled by `CIRCUIT_BREAKER_ENABLED` (default true). Every existing breaker wrapper gains an `enabled` flag. When false, the wrapper delegates directly to its inner callable and does not count failures, open, or wait for cooldown. When true, behaviour is unchanged. Wire the flag at every composition point that constructs a breaker: SMS delivery, WhatsApp/notification delivery, the AI gateway, and profile media. Missing a composition point is a defect. Disabling breakers is fail-open by design, so the boot log warns when they are disabled.

Acceptance criteria (verbatim):

- [ ] `CIRCUIT_BREAKER_ENABLED` is added with a default of true.
- [ ] SMS, WhatsApp/notification, AI gateway, and profile-media breakers all accept and honour `enabled`.
- [ ] When disabled, every call reaches the inner adapter, including after repeated failures, and no breaker opens.
- [ ] When enabled, the existing threshold, open, and cooldown behaviour is unchanged.
- [ ] The flag is wired at every composition point; a startup warning fires when breakers are disabled.
- [ ] Tests cover the enabled path at the existing threshold and the disabled path under repeated failures.

## Read-list (in order)

1. `modules/notify/adapters/transport.py` - `CircuitBreaker`, `CircuitBreakerChannel` (~1.2K).
2. `modules/notify/adapters/sms.py` - `build_sms_adapter` composition (~0.4K).
3. `modules/notify/adapters/whatsapp.py` - `build_whatsapp_adapter` composition (~0.4K).
4. `modules/intake/adapters/ai_provider_ext.py` - `CircuitBreakerAiGateway`, `build_ai_gateway` (~0.9K).
5. `modules/profile_media/adapters/media_store.py` - `_ProfileMediaCircuit` and its wiring (~0.8K).
6. `app/main.py` - breaker composition points (~0.3K).
7. `app/config.py` - `Settings` fields and `__post_init__` (~0.4K).

## Do NOT read

- Full adapters; provider HTTP details; unrelated modules; frontend; `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:backend` - green on 2026-11-01 (4309 passed, 2 skipped).
- `npm run typecheck:backend` - green on 2026-11-01.
- Full `npm run typecheck` has a pre-existing frontend declaration failure unrelated to ARCH-P1.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:backend` - enabled path at threshold and disabled path under repeated failures for every wrapper.
- `npm run typecheck:backend`.

## Handoff notes

- Add `enabled` to every breaker wrapper, including the separate profile-media breaker. Do not leave one composition point unwired.
- Disabled means a direct delegation: no failure counting, no open state, no cooldown wait. Enabled keeps today's behaviour exactly.
- Disabling breakers is fail-open by design. Log a warning at startup when they are disabled.
- This is a global switch; do not add per-integration flags.



