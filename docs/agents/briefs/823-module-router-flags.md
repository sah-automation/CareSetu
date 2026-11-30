# Brief - 823 Module router flags

**Ticket:** #823 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~3K tokens (budget 10K) - within budget

## Scope

Module router flags that gate HTTP router inclusion at the composition root. `MODULE_INTAKE_ENABLED`, `MODULE_CARE_ENABLED`, `MODULE_PARTNER_ENABLED`, `MODULE_AUDIT_ENABLED`, `MODULE_OBSERVABILITY_ENABLED`, and `MODULE_OPS_ENABLED` control their routers. The public directory router stays included because it is the AP discovery surface; `MODULE_PARTNER_ENABLED` gates partner onboarding and verification, not directory search. IAM, health, CSRF, and the inline patient profile routes are not gated. `MODULE_NOTIFY_ENABLED`, `MODULE_SETTLEMENT_ENABLED`, `MODULE_FULFILLMENT_ENABLED`, and `MODULE_DIAGNOSTICS_ENABLED` are accepted and validated but have no matching HTTP router today and are documented as inert. Flags gate HTTP route inclusion only; they do not stop outbox handlers, worker jobs, or module facades.

Acceptance criteria (verbatim):

- [ ] The six active module flags are added with a default of true and gate their routers at the composition root.
- [ ] Directory search, IAM, health, CSRF, and patient profile routes remain available when their neighbouring module is disabled.
- [ ] The four reserved flags are accepted and validated, and documented as having no runtime effect.
- [ ] A disabled router returns 404 while health and identity remain available.
- [ ] Directory remains available when partner onboarding is disabled.
- [ ] Outbox handlers, worker jobs, and facades are unaffected by router flags.
- [ ] Unit tests cover each active flag and the reserved-flag documentation behaviour.

## Read-list (in order)

1. `app/main.py` - router inclusion block (~0.6K).
2. `app/config.py` - `Settings` fields, `__post_init__`, `get_settings` (~0.7K).
3. `modules/partner/adapters/routes.py` - the distinction between `router` (partner onboarding/verification) and `directory_router` (~0.4K).
4. `tests/unit/test_app_shell.py` - app construction and route-availability prior art (~0.6K).

## Do NOT read

- Full router modules; unrelated modules; frontend; `docs/archive/`.

## Baseline verify (must pass before the first edit)

- `npm run test:unit:backend` - green on 2026-11-01 (4309 passed, 2 skipped).
- `npm run typecheck:backend` - green on 2026-11-01.
- Full `npm run typecheck` has a pre-existing frontend declaration failure unrelated to ARCH-P1.

## Done-verify (acceptance criteria → commands)

- `npm run test:unit:backend` - disabled-router 404, health/identity availability, directory availability when partner onboarding is disabled.
- `npm run typecheck:backend`.

## Handoff notes

- Gate router inclusion at the composition root, not inside each router.
- Never gate the directory router: it is the AP discovery surface and has no separate flag. `MODULE_PARTNER_ENABLED` gates partner onboarding and verification only.
- Never gate IAM, health, CSRF, or the inline patient profile routes.
- The four reserved flags have no matching HTTP router today; accept and validate them, and document that they have no runtime effect.
- Flags affect HTTP routes only. Outbox handlers, worker jobs, and module facades keep running.



