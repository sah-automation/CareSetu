# Brief — 825 ADR-0036 and ARCH-P1 env/deploy documentation

**Ticket:** #825 · **Parent:** #811 · **Refreshed:** 2026-11-01
**Reading surface:** ~5K tokens (budget 10K) — within budget

## Scope

The architecture record and operator documentation for ARCH-P1. Create ADR-0036, "CAP policy: hybrid CP/AP", recording the CP/AP split, primary-default routing with the AP allowlist and CP guard, the write-bearing GET exception, the cache policy including the PHI gate, the Redis limiter with local fallback, degraded mode, the circuit-breaker bypass, and the reserved settings. Record the three deviations from the plan: allowlist instead of default-allow, the PHI cache gate, and inert reserved fields. Update `.env.example` with every new variable, its default, and a short operator-facing note, grouped by database, Redis, rate limit, degraded/circuit, module, and reserved settings. Document the PgBouncer rule, the PHI cache rule, and the fail-open circuit-breaker behaviour in both the ADR and the environment example.

Acceptance criteria (verbatim):

- [ ] `docs/adr/0036-cap-policy-hybrid-cp-ap.md` exists and records the CP/AP split, allowlist + CP guard, write-bearing GET exception, cache/PHI policy, Redis limiter fallback, degraded mode, breaker bypass, and reserved settings.
- [ ] The ADR records the three deviations from the plan.
- [ ] `.env.example` lists every new variable with its default and an operator note, grouped as specified.
- [ ] The PgBouncer rule, PHI cache rule, and fail-open breaker behaviour are documented in both places.
- [ ] Documentation matches the implemented defaults and validation.
- [ ] `npm run lint` passes.

## Read-list (in order)

1. `docs/plans/architecture-improvements.md` Phase 1 (~0.7K).
2. `docs/plans/improvements/cap-policy-analysis.md` (~0.8K).
3. `docs/plans/improvements/scale-ready-architecture.md` (~0.5K).
4. `docs/plans/improvements/latency-improvement-plan.md` (~0.4K).
5. `docs/adr/0035-csp-report-only.md` — ADR format (~0.4K).
6. `.env.example` — grouping and comment style (~1K).
7. `render.yaml` — start command and comments (~0.4K).
8. `app/config.py` — the new settings added by #812-#824 (~0.8K).

## Do NOT read

- `docs/archive/`; unrelated ADRs; frontend; full implementation modules.

## Baseline verify (must pass before the first edit)

- `npm run lint` — green after #812-#824.
- All ARCH-P1 tickets #812-#824 complete.

## Done-verify (acceptance criteria → commands)

- `npm run lint`.
- Manual read-through: every new variable in `config.py` appears in `.env.example` with its default and a note.

## Handoff notes

- ADR number 0036 is the next free number. Title: "CAP policy: hybrid CP/AP".
- Record the three deviations explicitly: allowlist instead of default-allow, the PHI cache gate, and inert reserved fields.
- Document the write-bearing GET exception: doctor patients list, doctor cases list, and intake review queue write audit or egress rows and must stay on the primary.
- PgBouncer rule: keep pooling disabled and disable the asyncpg prepared-statement cache in the connection URL. Do not detect PgBouncer at runtime.
- PHI cache rule: profile and intake caches are off unless Redis is configured and `PHI_CACHE_ENABLED=true`. The managed Redis demo must keep it off.
- Circuit breakers are fail-open when disabled; say so in both the ADR and `.env.example`.
- Keep the environment example grouped: database, Redis, rate limit, degraded/circuit, module, reserved.



