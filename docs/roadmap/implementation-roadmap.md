# Project Phase Division & Implementation Roadmap

**System Name:** CareSetu - zero-inventory, pure-facilitator care-loop aggregator (Daltonganj beachhead)
**Document Version:** 1.0 (Baseline)
**Date:** 2026-08-07
**Lead Architect / TPM:** Engineering / Architecture (derived from PRD v1.0, System Context v1.0, Internal Modules v1.0)
**Upstream Inputs:** Module 4 PRD (`FEAT-001`–`FEAT-020`, `NFR-001`–`NFR-004`, `NFR-D01`, `NFR-D02`) | Module 5 Context (`EXT-001`–`EXT-004`, `ACT-001`–`ACT-005`) | Module 6 Whitebox (`MOD-001`–`MOD-011`)

---

## 1. Executive Phasing Strategy & Granular Roadmap Overview

### 1.1 Rationale for small-phase decomposition

CareSetu is a 20-feature, 12-module, 7-integration system with one dominating constraint: **`NFR-001` (total monthly operating + hosting + AI spend ≤ ₹2,000)**. That cost floor forces a modular monolith on a single VM + one PostgreSQL instance - which in turn makes a **single, small-AI-context-window, independently verifiable phase sequence** the only safe way to build it. Every phase is a slice that:

- **Builds, tests, and verifies independently** - no phase depends on the _outputs_ of an unbuilt phase to prove its own correctness (dependencies are limited to the _schemas/facades_ of already-built phases).
- **Introduces a versioned, idempotent schema delta** on the single PostgreSQL instance (one private schema per module - 11 from the Phase 1 baseline, plus the `observability` schema `PHASE-14A` adds).
- **De-risks the cost floor early** - the cheapest de-risking spikes (Hindi ASR, outbox round-trip) happen in Phase 0–1, before any LLM or provider spend is committed.
- **Matches the whitebox build order** - foundation/auth → trusted data engine → onboarding/directory → core workflows → integrations → events → admin/observability.

**Dependency spine (build order):**

```
PHASE-0  Hindi ASR spike ───────────────┐
PHASE-1  Foundation/CI ────────────┐    │
PHASE-2  IAM Auth (FEAT-001) ──────┤    │
PHASE-2.5 App shell & auth UI ─────┤    │
PHASE-2.6 Public face + chassis ───┤    │
PHASE-3  Record+Consent (FEAT-002) ┤    │
PHASE-4  Audit+Access View (FEAT-003, 020) ─┐
PHASE-5  Partner Onboarding (014, 015) ─────┤
PHASE-6  Directory (004, 005) ──────────────┤
PHASE-7  Intake+AI (006, 007) �-�─────────────┘  (needs Phase-0 gate)
PHASE-8  Care+Rx (008, 009) �-�─ Phase-7 (pre-summary), Phase-3 (consented history)
PHASE-8.1 Doctor console UI + pick-a-doctor (8.1) �-�─ Phase-8 (backend seams), Phase-6 (directory)
PHASE-9  Diagnostics (010, 011) �-�─ Phase-5 (lab partner), Phase-3 (record)
PHASE-10 Fulfillment (012, 013) �-�─ Phase-8 (approved rx)
PHASE-11 Settlement (016, 017) �-�─ Phase-8/9 (order context)
PHASE-12 Chronic Care (018) �-�─ Phase-3 (health schema)
PHASE-13 Notifications (019) �-�─ Phase-8 (rx schedules), Phase-12 (follow-ups)
PHASE-14A Observability + Monitoring �-�─ Phase-8 (loops in production), Phase-7 (AI metering)
PHASE-14B E2E + Release Readiness    �-�─ all phases
```

### 1.2 Phase Summary Mapping Table

| Phase ID        | Phase Name                                    | Primary Technical Scope                                                                                                                                                                                                                                                                                                                                                        | Target Deliverable                                       |
| :-------------- | :-------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------- |
| **`PHASE-0`**   | Hindi Voice Feasibility Spike                 | `EXT-002` ASR/structuring provider eval; `AMB-006` threshold spike (`RISK-EVAL-006`)                                                                                                                                                                                                                                                                                           | Go/no-go report + low-confidence fallback design         |
| **`PHASE-1`**   | Modular-Monolith Foundation & CI              | Monorepo skeleton, 11-schema baseline + migration harness, transactional-outbox round-trip, edge/gateway skeleton, cost-floor tech lock (`NFR-001`)                                                                                                                                                                                                                            | Green CI monolith + outbox event loop                    |
| **`PHASE-2`**   | Patient Identity & Phone-OTP Auth             | `MOD-001` IAM core + `EXT-001` SMS/OTP + patient PWA registration; JWT + RBAC at edge (`FEAT-001`)                                                                                                                                                                                                                                                                             | Register/verify/login loop with mocked SMS               |
| **`PHASE-2.5`** | Application Shell & Role-Based Routing        | Frontend chassis insert (#146): dual JWT storage (`ADR-0005`), root `AuthProvider`, `/login` + `/choose-role`, cookie-presence route guard, shared dashboard layout with role-conditional nav; additive `Set-Cookie` only (`REQ-003`)                                                                                                                                          | Login → OTP → role-routed dashboard shell                |
| **`PHASE-2.6`** | Resolved Public Face & Shared App Chassis     | Frontend chassis insert (spec #191, D1-D4): design tokens + Mukta, typed en/hi i18n engine, shadcn/ui groundwork, resolved ten-section homepage, two-density `AppShell` family via typed nav-config, per-role route groups + guards, split-auth skeletons (staff login, provider wizard), consent sheet + profile-completion skeleton; additive `MeResponse.phone` (`REQ-006`) | Resolved homepage + shared chassis for all roles         |
| **`PHASE-3`**   | Longitudinal Record & Consent Engine          | `MOD-003` LHR + `MOD-004` consent lifecycle + `check_consent` gate (`FEAT-002`)                                                                                                                                                                                                                                                                                                | Consent-gated longitudinal record APIs                   |
| **`PHASE-4`**   | Append-Only Audit Trail & Access History      | `MOD-011` hash-chained audit + tamper detection + operator query + patient access history (`FEAT-003`, `FEAT-020`)                                                                                                                                                                                                                                                             | Append-only audit engine + tamper tests                  |
| **`PHASE-5`**   | Partner Onboarding & Gated Activation         | `MOD-002` registration/credentials/verification + operator console + `MOD-001` role grants/MFA (`FEAT-014`, `FEAT-015`)                                                                                                                                                                                                                                                        | Partner register→verify→activate loop                    |
| **`PHASE-6`**   | Provider Directory & Profiles                 | `MOD-002` geo search, activated-only gating, credential display + expiry deactivation (`FEAT-004`, `FEAT-005`)                                                                                                                                                                                                                                                                 | Directory search + verified profiles                     |
| **`PHASE-7`**   | Symptom Intake & AI Pre-Summary               | `MOD-005` voice/text intake, `EXT-002` transcribe/structure, budget meter, low-confidence fallback (`FEAT-006`, `FEAT-007`)                                                                                                                                                                                                                                                    | Voice/text intake → structured pre-summary               |
| **`PHASE-8`**   | Care Case, Consult Handshake & E-Prescription | `MOD-006` case + rx lifecycle, doctor approval gate, `MOD-005` rx-draft facade (`FEAT-008`, `FEAT-009`)                                                                                                                                                                                                                                                                        | Pre-summary → handshake → approved e-prescription        |
| **`PHASE-8.1`** | Doctor Console UI & Pick-a-Doctor             | Frontend chassis insert: patient pick-a-doctor step (filtered directory, consent-at-pick, `MOD-004` atomic grant), doctor console (review queue, case workspace, prescription workflow), six backend deltas (pick write, queue read, pre-summary read, working rx read, low-confidence finalize, consultation fee) (`FEAT-008`, `FEAT-009` frontend)                           | Pick-a-doctor → doctor console → approved e-prescription |
| **`PHASE-9`**   | Diagnostics Booking & Report Match/Filing     | `MOD-007` booking, order-ID+patient match, wrong-upload protection, lab channel (`FEAT-010`, `FEAT-011`)                                                                                                                                                                                                                                                                       | Book → collect → upload → match → file/reject            |
| **`PHASE-10`**  | Pharmacy Fulfillment & Delivery               | `MOD-008` routing, fulfilment status, out-of-stock / delivery-failure choices, chemist channel (`FEAT-012`, `FEAT-013`)                                                                                                                                                                                                                                                        | Approved rx → route → deliver + failure workflows        |
| **`PHASE-11`**  | Settlement, Cancellations & Refunds           | `MOD-009` outcome recording, `EXT-004` UPI exception path (HMAC/idempotent), policies, partner-direct refunds (`FEAT-016`, `FEAT-017`)                                                                                                                                                                                                                                         | Settlement recording + facilitated-payment exception     |
| **`PHASE-12`**  | Chronic Care Loop - Metrics & Follow-Ups      | `MOD-003` chronic metrics + follow-up plans + due-eval scheduler (`FEAT-018`)                                                                                                                                                                                                                                                                                                  | Daily BP/sugar logging + follow-up nudges                |
| **`PHASE-13`**  | WhatsApp Notifications                        | `MOD-010` templates (hi/en), `EXT-003` signed callbacks, retry, in-app inbox (`FEAT-019`)                                                                                                                                                                                                                                                                                      | Dosage reminders + 30/90-day nudges delivered            |
| **`PHASE-14A`** | Observability & Monitoring Platform           | Front-carved observability slice: structlog JSON logs, Sentry, OpenTelemetry → Grafana Cloud, Langfuse AI spans, `MOD-013` `observability` aggregates + operator Observability tab (`NFR-001`, `NFR-003`, `ADR-0024`/`0025`/`0026`)                                                                                                                                            | Operator sees cost, quality, latency, health and alerts  |
| **`PHASE-14B`** | Release Readiness (was `PHASE-14`)            | Full care-loop E2E (`KPI-001`), audit wiring, backup/restore drill, launch env, cost-under-budget release gate                                                                                                                                                                                                                                                                 | Verified full loop + Daltonganj release readiness        |

**Module primary build phases:** `MOD-001`→2, `MOD-002`→5, `MOD-003`→3, `MOD-004`→3, `MOD-005`→7, `MOD-006`→8, `MOD-007`→9, `MOD-008`→10, `MOD-009`→11, `MOD-010`→13, `MOD-011`→4, `MOD-013`→14A. (Phase 1 scaffolds all modules; later phases extend already-built modules' facades where the traceability matrix in §5 shows it.) The two schema-less seams from the doctor-console/profiles batch - `MOD-012` (doctor console) and the `profile-media` storage adapter - have no primary build phase of their own; both landed with the batch (§2.8a §8).

**Delivery status (as of 2026-09-15; extended 2026-09-24 for the doctor-console/profiles batch #529; extended 2026-09-30 for batch #599):** `PHASE-0`, `PHASE-1`, `PHASE-2`, and the two chassis inserts `PHASE-2.5` (#146) / `PHASE-2.6` (spec #191) are built, verified, and deployed to the split-origin demo (Vercel frontend + Cloud Run backend - see `ADR-0007`). `PHASE-8` (MOD-006 care case + e-prescription) is delivered on the backend - see its §2.8 status; the doctor console UI and pick-a-doctor flow are delivered as the chassis insert `PHASE-8.1` (see §2.8a). All other phases stay as the §3.1 delivery matrix records. Canonical written form for the insert IDs is dotted (`PHASE-2.5`, `PHASE-2.6`, `PHASE-8.1`); ticket brief folders spell them dash-style (`PHASE-2-5-*`, `PHASE-2-6-*`, `PHASE-8-1-*`) for filesystem safety. (2026-09-24) The two console tabs that `PHASE-8.1` left as "coming soon" placeholders - Patients and Profile - are now delivered, closing the batch #529 scope; see §2.8a §8. (2026-09-30) Batch #599 delivers the profile redesign documentation set as a maintenance-grade pass over delivered surfaces (ADR-0021/0022, glossary updates, PRD/module/roadmap/blueprint/research updates).

---

## 2. Granular Phase Breakdown Specifications

---

### 2.0 Phase 0: Hindi Voice Feasibility Spike

- **Phase ID:** `PHASE-0-HINDI-ASR-SPIKE`
- **Phase Strategic Objective:** Prove, before any production LLM spend is committed, that a freemium `EXT-002` tier can transcribe and structure Hindi voice intake (target dialect spectrum) well enough for doctor-reviewed pre-summaries within the `NFR-001` budget and ≤ 30 s timeouts.
- **Release Readiness Criteria:** A written spike report on the sample corpus: transcription quality metric, Hindi structuring accuracy, per-call ₹cost + token estimate extrapolated to KPI-001 volume, provider selection, and a **go / no-go** recommendation. The `AMB-006` low-confidence threshold and forced-doctor-review fallback are validated on the sample. No production code is merged.

#### 1. In-Scope Modules & Features

| PRD Feature ID                     | Feature Name                       | Internal Module ID (Mod 6) | External Interface ID (Mod 5) |
| :--------------------------------- | :--------------------------------- | :------------------------- | :---------------------------- |
| `FEAT-007` (feasibility gate only) | AI Clinical Pre-Summary Generation | `MOD-005` (Intake & AI)    | `EXT-002` (LLM/AI Provider)   |

#### 2. Deferred / Out-of-Scope Items

- No production wiring, no `intake` schema, no budget-meter implementation - only a throwaway prototype against provider sandboxes.
- No e-prescription drafting validation here (deferred to `PHASE-8`).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** None.
- **Tables / Entities Created/Modified:** None.
- **Migration Scripts:** None.

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** Throwaway provider sandbox keys + a local sample-audio corpus (recorded or vendor sample sets). No persistent infra.
- **CI/CD Requirements:** None (research phase). Findings recorded in the spike report and fed to `PHASE-7` design.

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By  | Potential Risk                                      | Mitigation Plan                                                                                     |
| :----------------------- | :-------------------------------------------------- | :-------------------------------------------------------------------------------------------------- |
| `EXT-002` freemium quota | Provider quota too small for realistic sample       | Test 2–3 providers; budget a tiny paid allowance within `NFR-001`                                   |
| `RISK-EVAL-006`          | Hindi ASR quality below usefulness on low-cost tier | Measure early; if no-go, fall back to text-first intake with voice as an upload-for-doctor artifact |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** Stress-test the `AMB-006` confidence threshold semantics and the "low confidence → forced doctor review" fallback; validate that a Hindi-quality floor can be expressed as a testable acceptance bar.
- **Target for `prototype`:** Throwaway voice→transcript→structured-fields pipeline against 2–3 candidate providers.
- **Target for `to-spec` & `to-tickets`:** Scope boundary = nothing ships; output is a decision record + go/no-go gate consumed by `PHASE-7` (LLM provider choice, timeout/retry, threshold constants).

---

### 2.1 Phase 1: Modular-Monolith Foundation & CI

- **Phase ID:** `PHASE-1-FOUNDATION`
- **Phase Strategic Objective:** Stand up the cost-floor modular monolith skeleton - monorepo, one FastAPI backend + async worker + shared Next.js frontend, single PostgreSQL with the 11-schema baseline, transactional-outbox round-trip, edge/gateway skeleton, and a CI/CD pipeline that enforces module isolation.
- **Release Readiness Criteria:** CI green on `lint` / `unit` / `migration-check` / `integration`; an **outbox → dispatcher → idempotent subscriber round-trip test** passes end-to-end; a hello-world route on each of the three frontends renders under the 1.5 MB page budget (`NFR-003`); the local native PostgreSQL (no Docker) serves integration tests; backup scaffolding job exists (`NFR-004` floor).

#### 1. In-Scope Modules & Features

| PRD Feature ID                                  | Feature Name         | Internal Module ID (Mod 6)                                                   | External Interface ID (Mod 5) |
| :---------------------------------------------- | :------------------- | :--------------------------------------------------------------------------- | :---------------------------- |
| - (infrastructure phase; no `FEAT-xxx` claimed) | All module scaffolds | `MOD-001`…`MOD-011` (empty bounded-context packages, facades, outbox tables) | -                             |

#### 2. Deferred / Out-of-Scope Items

- Any feature logic (all `FEAT-xxx` start from Phase 2 onward).
- Real external provider adapters (mocks only in CI).
- Persistent production hosting (launch env is Phase 14).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL instance provisioned (dev/staging); MinIO (S3-compatible) for PHI media; Redis optional.
- **Tables / Entities Created/Modified:** Baseline migration creates the **11 private schemas** (`iam`, `partner`, `health`, `consent`, `intake`, `care`, `diagnostics`, `fulfillment`, `settlement`, `notify`, `audit`) + the **outbox DDL template** (per-module `*_outbox` tables instantiated by each module's own migration from Phase 2 onward).
- **Migration Scripts:** `v0.0__bootstrap_schemas.sql` (schemas + outbox template); Alembic async baseline.

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** Local native PostgreSQL (no Docker). The staging VM with TLS termination (Caddy/nginx) behind the edge is **deferred** until a server is provisioned (see the CI/CD note below).
- **CI/CD Requirements:** GitHub Actions pipeline - lint (incl. **CI-enforced no-cross-schema-import rule**), unit tests, migration apply + seed on a throwaway DB, integration round-trip test. Verification stays on `main` via this pipeline alone; deploy-to-staging-on-merge and the staging-branch flow are future options once a staging server is provisioned.
- **Local test harness (established here):** pytest + vitest unit suites, integration tests vs a native PostgreSQL (no Docker), the **Playwright** E2E harness (established here; the first E2E spec and CI job land in Phase 2 with the patient auth routes, per roadmap §3.2 and the `.github/workflows/ci.yml` comment), `gitleaks`/`bandit`/`pip-audit` security scans, `alembic` single-head `migration-check`, all gated locally by **pre-commit** and runnable in CI via the same commands (`npm run test|lint|typecheck|scan|migration-check`; `.github/workflows/ci.yml`). See `docs/standards/coding-standards.md` §6.

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By         | Potential Risk                                                  | Mitigation Plan                                                                                |
| :------------------------------ | :-------------------------------------------------------------- | :--------------------------------------------------------------------------------------------- |
| None (phase 0 is advisory only) | Module-isolation discipline erodes later, violating whitebox §1 | CI lint blocks cross-schema imports / cross-schema FKs from day one                            |
| Cost floor (`NFR-001`)          | A paid framework or managed broker sneaks in                    | Tech stack locked in PR: FastAPI + SQLAlchemy 2.0 + PostgreSQL + Next.js, no paid dependencies |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** Validate the outbox/dispatcher at-least-once + idempotency contract and the DB-per-module isolation rule as the skeleton's non-negotiable seams.
- **Target for `prototype`:** The outbox round-trip harness (publish → poll → fan-out → idempotent dedupe).
- **Target for `to-spec` & `to-tickets`:** Scope boundary = scaffold packages per module (11), outbox utility, dispatcher, edge middleware (JWT-verify stub + rate-limit stub), migration harness, CI config. No business logic.

---

### 2.2 Phase 2: Patient Identity & Phone-OTP Authentication

- **Phase ID:** `PHASE-2-IAM-AUTH`
- **Phase Strategic Objective:** Deliver the patient identity core - phone-OTP registration with duplicate resolution, session JWT issuance/validation, RBAC scope enforcement at the edge - so every later phase has a trustworthy caller identity (`FEAT-001`).
- **Release Readiness Criteria:** E2E: register → OTP (mocked SMS) → verify → authenticated session → access a protected route; duplicate phone re-registration resolves to the existing identity; OTP single-use, 5-min TTL, ≥ 60 s resend cooldown; `validate_token` p95 < 100 ms (measured - pinned by a benchmark unit test, PHASE-2 REM T9 #79); `patient.auth_failed` and consent/access-denial attempts written to audit events (authenticated denials only - anonymous 401s stay log-only, PHASE-2 REM T7 #87).

#### 1. In-Scope Modules & Features

| PRD Feature ID | Feature Name                    | Internal Module ID (Mod 6)    | External Interface ID (Mod 5)            |
| :------------- | :------------------------------ | :---------------------------- | :--------------------------------------- |
| `FEAT-001`     | Patient Registration & Identity | `MOD-001` (Identity & Access) | `ACT-001` (Patient), `EXT-001` (SMS/OTP) |

#### 2. Deferred / Out-of-Scope Items

- Partner credential accounts & operator MFA (Phase 5).
- Stronger-than-OTP identity (open `GAP-001` - OTP baseline kept).
- Any record/consent behavior (Phase 3).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL `iam` schema.
- **Tables / Entities Created/Modified:** `identities` (phone_e164 unique, status Unverified/Active/Suspended), `otp_challenges` (hashed OTP, single-use, TTL 5 min, cooldown), `sessions` (jti, expiry, scope), `role_grants` (patient role), `iam_outbox`.
- **Migration Scripts:** the shipped alembic series `v1.0__init_iam`, `v1.1__otp_lockout_counters`, `v1.2__session_refresh_tokens`.

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** `EXT-001` SMS provider key in staging (mock in CI); rate-limit config on `/otp` + `/auth` endpoints (`NFR-SEC-004`); OTP hashed at rest, never logged.
- **CI/CD Requirements:** Auth E2E suite runs against the mocked SMS adapter in CI; real-SMS smoke test gated to staging. The dev/test OTP read-back route `GET /v1/auth/dev/otp` (gated to the mock SMS adapter and `dev`/`test` environments) is kept so the E2E auth loop stays deterministic once SMS delivery moved off the request path; it is the only plaintext-OTP surface and never ships outside dev/test (PHASE-2 REM T4 #86). A repo-wide `check_event_names` gate enforces internal-modules.md §4.2 as the single source of truth for event names, so a drifted name (e.g. a legacy snake_case telemetry name) fails CI instead of silently desyncing code from the docs (PHASE-2 REM T1 #84).

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By            | Potential Risk                                           | Mitigation Plan                                                                  |
| :--------------------------------- | :------------------------------------------------------- | :------------------------------------------------------------------------------- |
| `PHASE-1` (skeleton, outbox, edge) | SMS gateway best-effort outage bricks logins (`NFR-004`) | Refresh path independent of SMS; resend gate; OTP stored hashed so retry is safe |
| `EXT-001` API key in dev           | Blocked local workflow                                   | In-CI mock adapter; provider key only in staging env vars                        |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** Brute-force / cooldown semantics on `resend_otp` + `verify_otp`; duplicate-identity resolution under concurrent registration (`FEAT-001` edge case).
- **Target for `prototype`:** Patient PWA registration/OTP screen (mobile-first, ≤ 1.5 MB).
- **Target for `to-spec` & `to-tickets`:** Scope boundary = `register_patient`, `verify_otp`, `resend_otp`, `issue_session`/`refresh`, `validate_token` + RBAC scope resolver + patient PWA auth routes. Nothing about records/consent.

---

### 2.2a Phase 2.5: Application Shell & Role-Based Routing

- **Phase ID:** `PHASE-2.5-APP-SHELL` (tracked issue-side as #146 per the roadmap-inventory exception now closed; see §1.2 delivery note)
- **Status:** Delivered - issues #146/#147-#154, PRs #156-#158; deployed 2026-08-23.
- **Phase Strategic Objective:** Frontend enablement inserted between the IAM core and the record engine: marketing homepage, dedicated `/login`, root session context with validate-on-mount and auto-refresh, a cookie-based edge guard, and a shared dashboard layout with role-conditional navigation - so every later channel phase mounts feature UI into an existing shell instead of re-plumbing routing and auth state.
- **Release Readiness Criteria:** E2E: homepage → `/login` → phone → OTP (mocked SMS) → redirect to `/patient`; unauthenticated hits on protected routes redirect to `/login`; multi-role users pick a role at `/choose-role` and the choice persists for the session; expired JWT auto-refreshes mid-session; failed refresh clears state and redirects; backend sets an httpOnly cookie additively with response bodies unchanged (`ADR-0005`).

#### 1. In-Scope Modules & Features

No new PRD feature - this is cross-cutting web-channel chassis work anchored to `REQ-003` (web-first channel) with `REQ-006` (en/hi) carried by the login flow.

| PRD Anchor                    | Scope                               | Internal Module ID        | External Interface ID |
| :---------------------------- | :---------------------------------- | :------------------------ | :-------------------- |
| `REQ-003` (web-first channel) | App shell, auth pages, role routing | `MOD-001` (additive only) | `ACT-001` (Patient)   |

#### 2. Deferred / Out-of-Scope Items

- Partner/operator phone+OTP auth flows and MFA (Phase 5).
- Feature content behind dashboard placeholders - each owning phase fills its own.
- Dark mode / theme switching; notification bell function (Phase 13).
- Backend RBAC beyond the existing patient scope (Phase 5 adds partner/operator scopes).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** none.
- **Backend delta:** `POST /v1/auth/session` and `POST /v1/auth/refresh` gain an additive `Set-Cookie` header (`httpOnly`, `Secure` outside dev/test, `SameSite=Strict`, `Path=/`, `maxAge` = JWT TTL); response bodies unchanged. Decision record: `ADR-0005`.
- **Migration Scripts:** none.

#### 4. Infrastructure, DevOps & Environment Targets

- Tailwind CSS introduced alongside existing CSS Modules (auth wizard keeps CSS Modules; design tokens mapped into the Tailwind config).
- CI: middleware/AuthContext/login/dashboard unit suites (vitest + Testing Library); serial Playwright auth-loop extended to homepage → login → dashboard → logout.
- Session storage discipline per `ADR-0005`: httpOnly cookie for the edge guard (presence check only, never JWT claims), localStorage for the API client's Authorization header.

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By             | Potential Risk                                                              | Mitigation Plan                                                                                                                    |
| :---------------------------------- | :-------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| `PHASE-2` (IAM endpoints, contract) | Guard depends on a backend cookie that cannot exist on split-origin deploys | Superseded by the `ADR-0005` amendment: client-written `caresetu_authed` hint cookie feeds the guard; topology rules in `ADR-0007` |
| `PHASE-1` (edge/gateway skeleton)   | Auth UX drifts from gateway RBAC truth                                      | Real authorization stays at the gateway; guard and context are UX-only layers validated against `/v1/me`                           |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** dual-storage trade-offs and middleware scope - resolved as `ADR-0005`; revisit when staff auth lands.
- **Target for `prototype`:** dashboard shell + login flow static views (done pre-implementation).
- **Target for `to-spec` & `to-tickets`:** delivered as tickets #147-#154 (T1-T8 briefs under `docs/agents/briefs/PHASE-2-5-*`). Scope boundary = frontend shell/auth/routing plus the additive Set-Cookie; no business logic.

---

### 2.2b Phase 2.6: Resolved Public Face & Shared App Chassis

- **Phase ID:** `PHASE-2.6-PUBLIC-FACE-CHASSIS` (spec #191; ratified-with-D1-D4)
- **Status:** Delivered - tickets #192-#206, PR #190 follow-ups; deployed 2026-08-23.
- **Phase Strategic Objective:** Turn the PHASE-2.5 skeleton into the resolved public face and shared app chassis: adopted design tokens and Mukta typography, typed bilingual i18n, shadcn/ui groundwork inside the page budget, the resolved ten-section homepage, a two-density shell family driven by one typed nav-config per role, group-correct route guards with return-url preservation, consolidated account menu and PageHeader conventions, split-auth page skeletons wired to marked integration points, first-login profile-completion wizard, and the reusable consent-moment sheet - so later phases ship feature UI without re-plumbing shell, i18n, or navigation.
- **Planning decisions (from #191):** D1 default profile language `"en"` until set (wizard asks language in step 1; anonymous visitors use device preference else `"en"`); D2 operator console ships as full-shell skeleton with Soon badges, real launch set deferred to Phases 4/5; D3 a gitignored `PROTO-PHASE-2.6` static prototype precedes implementation; D4 the session/me payload gains an additive `phone` field - the phase's only backend delta.
- **Release Readiness Criteria:** homepage renders all ten sections bilingually with the parity gate green; guards redirect unauthenticated app-route hits to the group-correct entry preserving `?return=`; consent sheet passes the focus-trap/Escape/focus-return contract and axe scans; page budget holds (~603 KB measured vs the 1.5 MB cap); contract gate covers `GET /v1/me` including `phone`; live smoke stays byte-stable (patient login path and demo OTP banner copy unchanged).

#### 1. In-Scope Modules & Features

Still no new PRD feature - resolved chassis anchored to `REQ-003` + `REQ-006`, governed by `docs/design/ui-blueprint.md`.

| PRD Anchor            | Scope                                                                        | Internal Module ID        | External Interface ID                  |
| :-------------------- | :--------------------------------------------------------------------------- | :------------------------ | :------------------------------------- |
| `REQ-003` / `REQ-006` | Public face, shared chassis, split-auth skeletons, consent/profile skeletons | `MOD-001` (additive only) | `ACT-001` (Patient), prospective staff |

#### 2. Deferred / Out-of-Scope Items

- Partner phone-OTP login, operator MFA and the partner credential-account backend (Phase 5; gaps G3/G4 - the login method is settled in ADR-0016) - staff login submits stay inert.
- Public provider directory search API (G2) - homepage renders the graceful empty state.
- Profile-fields persistence endpoint and server-side gating enforcement (G5).
- Partner event fan-out to patient surfaces (G6/G7); doctor-initiated consent request event.
- Real operator console pages (D2 defers to Phases 4/5); disputes backing feature (G9).
- Dark mode, offline-first PWA, CSV export from Audit, final logo/artwork files.
- All roadmap-domain backend work (record, consent engine, diagnostics, pharmacy, settlement, WhatsApp).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** none.
- **API delta (D4):** protected session/me response schema extended additively with the caller's E.164 `phone` alongside subject id and roles; error envelope, RBAC scoping, rate limiting untouched; OpenAPI-vs-frontend contract gate updated to match.
- **Migration Scripts:** none.

#### 4. Infrastructure, DevOps & Environment Targets

- shadcn/ui on the Tailwind v3 registry (new-york, Radix base), lazy adoption starting with button/dropdown-menu/sheet/skeleton; token bridge maps semantic slots onto the existing tokens.css source.
- Page-budget measurement extended to the homepage and one representative route per role group; lighthouse re-baselined against the resolved homepage; bilingual parity enforced by unit test; axe coverage extended to consent sheet and homepage.
- Deployed-smoke stability constraint: patient login route path and demo OTP banner copy stay byte-stable because the deployed live smoke asserts them literally.

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By                      | Potential Risk                                          | Mitigation Plan                                                                                                     |
| :------------------------------------------- | :------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------ |
| `PHASE-2.5` (shell, auth context)            | Shell rework regresses working auth flows               | Additive rework behind the same ADR-0005 seams; serial auth-loop e2e extended, not replaced                         |
| Split-origin deployment (Vercel + Cloud Run) | Cookie-presence guard sees no session cookie cross-site | Client-written `caresetu_authed` hint cookie (ADR-0005 amendment); topology invariants in `ADR-0007`; fixed in #208 |
| Byte-stable live smoke                       | Copy/path refactors silently break deployed gates       | Stability pins in T14 (#205); smoke assertions kept literal                                                         |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for `prototype`:** executed as `PROTO-PHASE-2.6` per D3 (gitignored, never committed).
- **Target for `to-spec` & `to-tickets`:** delivered as tickets #192-#206 (briefs under `docs/agents/briefs/PHASE-2-6-*`); blueprint §12 annotated ratified-with-D1-D4.
- **Consent sheet and provider wizard are front-runs:** their backends belong to Phases 3 and 5 respectively - integration points are marked in code; do not re-scope those features into this phase.

---

### 2.3 Phase 3: Longitudinal Record & Consent Engine

- **Phase ID:** `PHASE-3-RECORD-CONSENT`
- **Phase Strategic Objective:** Build the trusted data core - the patient's single longitudinal record plus the per-action consent registry that gates every share - establishing the `check_consent` hot path every later module will call (`FEAT-002`).
- **Release Readiness Criteria:** On `patient.registered` (from Phase 2), a record shell + empty consent profile are created; consent request→grant→revoke→version transitions persist and are immediately effective; `check_consent` returns deny without a live grant (p95 < 50 ms); 100% of consent/record-access actions are emitted as audit events (`KPI-006`); the record is only readable by its owner or a live-consent counterparty.

#### 1. In-Scope Modules & Features

| PRD Feature ID | Feature Name                                    | Internal Module ID (Mod 6)            | External Interface ID (Mod 5) |
| :------------- | :---------------------------------------------- | :------------------------------------ | :---------------------------- |
| `FEAT-002`     | Longitudinal Health Record & Per-Action Consent | `MOD-003` (LHR) + `MOD-004` (Consent) | `ACT-001` (Patient)           |

#### 2. Deferred / Out-of-Scope Items

- Append-only audit _engine_ (Phase 4) - this phase only emits audit events.
- Chronic metrics & follow-ups (Phase 12); record entries from prescriptions/reports (phases 8–9 events).
- Deletion/retention/portability decisions (open `GAP-005`/`GAP-013` - record retained for account life; operator-mediated deletion).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL `health` + `consent` schemas.
- **Tables / Entities Created/Modified:** `health`: `patient_records`, `record_entries`, `record_access_history`, `health_outbox`; `consent`: `consents` (patient_id, counterparty_type/id, record_scope, status, version), `consent_events` (requested/granted/revoked), `egress_log`, `consent_outbox`.
- **Migration Scripts:** `v2.0__init_health_consent.sql`.

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** Redis consent-status cache (optional, SQL fallback); object-storage prefixes reserved for `MOD-003` attachments (not yet written).
- **CI/CD Requirements:** Consent-state-machine property tests + `check_consent` latency check in CI; audit-event emission asserted.

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By                       | Potential Risk                                     | Mitigation Plan                                                                                       |
| :-------------------------------------------- | :------------------------------------------------- | :---------------------------------------------------------------------------------------------------- |
| `PHASE-2` (`patient.registered` event)        | Consent-gate hot-path latency degrades every share | `check_consent` cached + p95 < 50 ms budget; revocation written durably before grant treated inactive |
| Open `GAP-013` (consent versioning specifics) | Behavior drift if decision changes                 | Implement the PRD baseline (re-grant = new version) and flag for grilling                             |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** Revocation semantics (future sharing stops, previously shared data handling), consent versioning, `egress_log` scope, and the `check_consent` contract consumed by `MOD-005`/`MOD-006`/`MOD-007`.
- **Target for `prototype`:** Per-action consent grant/revoke UX in the patient PWA.
- **Target for `to-spec` & `to-tickets`:** Scope boundary = `create_record`, `get_own_record` (owner-only), `request/grant/revoke_consent`, `check_consent`, `list_consents`, `list_egress_log`; record shell on `patient.registered`. No audit queries yet.

---

### 2.4 Phase 4: Append-Only Audit Trail & Access History

- **Phase ID:** `PHASE-4-AUDIT-ENGINE`
- **Phase Strategic Objective:** Deliver the compliance backbone - an append-only, hash-chained audit engine with tamper detection, plus the patient access-history view, so every regulated act across the system can be demonstrated (`FEAT-003`, `FEAT-020`).
- **Release Readiness Criteria:** Audit events from IAM (auth failures/OTP), consent lifecycle, and record access are appended with `prev_hash` linkage; UPDATE/DELETE on `audit_events` is rejected at the DB level and the attempt recorded as a tamper event; operator audit query (RBAC all-records) and patient `get_access_history` (own record only) return complete, ordered results; tamper-detection E2E test passes.

#### 1. In-Scope Modules & Features

| PRD Feature ID | Feature Name                       | Internal Module ID (Mod 6)              | External Interface ID (Mod 5) |
| :------------- | :--------------------------------- | :-------------------------------------- | :---------------------------- |
| `FEAT-003`     | Patient Record Access & Audit View | `MOD-003` (LHR) + `MOD-011` (Audit)     | `ACT-001` (Patient)           |
| `FEAT-020`     | Audit Trail & Consent Lifecycle    | `MOD-011` (Audit) + `MOD-004` (Consent) | `ACT-005` (Operator)          |

#### 2. Deferred / Out-of-Scope Items

- Audit wiring for prescription/report/settlement/notification acts - built in their owning phases (8, 9, 11, 13), all funneling into the engine built here.
- Audit retention/expiry decision (open `GAP-011` - retained; expiry carried forward).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL `audit` schema.
- **Tables / Entities Created/Modified:** `audit_events` (event_type, actor_id, target_id, scope, timestamp, prev_hash, hash - append-only, DB-level revoke of UPDATE/DELETE), `tamper_attempts`, `audit_outbox`.
- **Migration Scripts:** `v3.0__init_audit.sql` (+ DB permission statements enforcing append-only).

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** None new - rides the Phase 1 stack; audit appends share the daily-backup durability floor (`NFR-004`).
- **CI/CD Requirements:** Hash-chain integrity test (replay all events, verify chain), tamper test, RBAC tests for `query_audit` / `get_access_history`.

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By               | Potential Risk                             | Mitigation Plan                                                                 |
| :------------------------------------ | :----------------------------------------- | :------------------------------------------------------------------------------ |
| `PHASE-2`/`PHASE-3` (event producers) | Append-only bypass via DB superuser or bug | DB-level revoke + hash-chain verification in CI + tamper attempt self-recording |
| Open `GAP-011` (retention)            | Re-audit cost if retention changes         | Retention as config, engine independent of it                                   |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** Tamper-detection guarantees, retention/expiry (open `GAP-011`), and what "regulated act" must include per `NFR-D01`.
- **Target for `prototype`:** Operator audit-view screens (filter by actor/type/scope) and patient access-history view.
- **Target for `to-spec` & `to-tickets`:** Scope boundary = audit append API + outbox consumer + hash chain, `query_audit`, `get_access_history`, `record.denied` handling, tamper detection. No partner/fulfillment audit wiring yet.

---

### 2.5 Phase 5: Partner Onboarding & Gated Activation

- **Phase ID:** `PHASE-5-PARTNER-ONBOARDING`
- **Phase Strategic Objective:** Let doctors, labs, and chemists register openly and be activated only after credential verification, with an operator console to run the gate - so no unverified partner can ever receive patients (`FEAT-014`, `FEAT-015`).
- **Release Readiness Criteria:** Partner register → submit credentials → `[Under Verification]` → operator approve/reject → `[Active]`/`[Rejected]`; rejected partners notified of the specific failure; activation state published as `partner.activated`/`partner.rejected` and consumed by `MOD-001` (role grant/deny); every operator decision audited; verification queue sortable by registration age (KPI-004 input); operator login requires MFA.

#### 1. In-Scope Modules & Features

| PRD Feature ID | Feature Name                                 | Internal Module ID (Mod 6)                 | External Interface ID (Mod 5) |
| :------------- | :------------------------------------------- | :----------------------------------------- | :---------------------------- |
| `FEAT-014`     | Open Registration & Gated Activation         | `MOD-002` (Partner) + `MOD-001` (accounts) | `ACT-002/003/004` (partners)  |
| `FEAT-015`     | Operator Console - Verification & Moderation | `MOD-002` (Partner) + `MOD-011` (Audit)    | `ACT-005` (Operator)          |

#### 2. Deferred / Out-of-Scope Items

- Directory search / profiles (Phase 6).
- Automated credential expiry/revocation detection (Phase 6).
- Verification mechanism beyond baseline (`AMB-003` - automated checks + manual review for flagged cases).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL `partner` schema; `iam` extended.
- **Tables / Entities Created/Modified:** `partner`: `partner_profiles` (type doctor|lab|chemist, status), `partner_credentials` (registration/license refs, verified flag, expiry), `partner_verifications` (queue, status, decision), `service_areas`, `partner_outbox`; `iam`: `role_grants` extended for partner + operator roles and MFA fields.
- **Migration Scripts:** `v4.0__init_partner.sql`, `v4.1__iam_roles_mfa.sql`.

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** Operator Console route group in the shared Next.js deploy (role-scoped); credential document upload to object storage `partner/` prefix.
- **CI/CD Requirements:** Activation state-machine tests; RBAC tests for operator-only `operator_decision`; audit of every decision.

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By              | Potential Risk                                      | Mitigation Plan                                                                |
| :----------------------------------- | :-------------------------------------------------- | :----------------------------------------------------------------------------- |
| `PHASE-2` (IAM credential accounts)  | Manual-review headcount blows `NFR-001` (`AMB-003`) | Automated checks default; manual only for flagged cases; KPI-004 ≤ 48 h median |
| Real credential verification sources | Local partner docs not machine-verifiable           | Accept uploaded credential artifacts; operator review queue                    |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** `AMB-003` verification automation vs. manual split; deactivation semantics on failed re-verification.
- **Target for `prototype`:** Operator verification queue (approve/reject, flag, priority-by-age) and partner registration form.
- **Target for `to-spec` & `to-tickets`:** Scope boundary = `register_partner` (with phone confirmation), partner phone-OTP login on `POST /v1/auth/partner/*` (ADR-0016), `submit_credentials`, `list_verification_queue`, `operator_decision`, role grant/deny on activation events, operator MFA login. No directory search.

---

### 2.6 Phase 6: Provider Directory & Profiles

- **Phase ID:** `PHASE-6-DIRECTORY`
- **Phase Strategic Objective:** Let patients find and trust providers - distance-sorted search over **activated-only** partners with verified credential display, and automatic deactivation when a credential expires or is revoked (`FEAT-004`, `FEAT-005`).
- **Release Readiness Criteria:** Search within Daltonganj + peri-urban returns only `[Active]` partners, sorted by distance (p95 < 250 ms cached); profile shows verified credentials + "verified" indicator; on credential expiry/revocation the partner is deindexed and the indicator removed; empty state shows "no providers found" + adjacent-area results; `directory.search` / `partner.selected` (supersedes the PRD's legacy `provider_selected`) / `credential.invalidated` events emitted.

#### 1. In-Scope Modules & Features

| PRD Feature ID | Feature Name                           | Internal Module ID (Mod 6)      | External Interface ID (Mod 5) |
| :------------- | :------------------------------------- | :------------------------------ | :---------------------------- |
| `FEAT-004`     | Provider Directory & Search            | `MOD-002` (Partner & Directory) | `ACT-001` (Patient)           |
| `FEAT-005`     | Provider Profiles & Credential Display | `MOD-002` (Partner & Directory) | `ACT-001`, `ACT-002/003/004`  |

#### 2. Deferred / Out-of-Scope Items

- Ratings/reviews, consultation slots, availability calendars.
- Multi-city geo expansion (`ISSUE-004` - Daltonganj only at launch).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL `partner` schema (extension).
- **Tables / Entities Created/Modified:** `directory_index` (geo point, specialties, active flag, service area), `partner_credentials` gains expiry/revoked fields + deactivation triggers.
- **Migration Scripts:** `v5.0__directory_index.sql` (PostGIS optional; SQL point/range fallback at cost floor).

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** Redis search cache (invalidated on activation/revocation); geo index in Postgres.
- **CI/CD Requirements:** Search-gating tests (deactivated partner never returned), credential-expiry deactivation test, geo-range tests.

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By        | Potential Risk                          | Mitigation Plan                                                                       |
| :----------------------------- | :-------------------------------------- | :------------------------------------------------------------------------------------ |
| `PHASE-5` (activated partners) | Geo accuracy in peri-urban Daltonganj   | SQL range fallback + explicit `service_areas`; no reliance on precise reverse-geocode |
| `REQ-028` gating rule          | Stale cache returns deactivated partner | Cache invalidation on `partner.activated`/`credential.invalidated` events             |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** "No results → adjacent providers" semantics; credential-expiry detection cadence; search relevance (specialty + distance weighting).
- **Target for `prototype`:** Directory list + provider profile screens (verified badge, credential display) on the patient PWA.
- **Target for `to-spec` & `to-tickets`:** Scope boundary = `search_directory`, `get_provider_profile`, `invalidate_credential` + deindex, directory_index caching. No bookings yet.

---

### 2.7 Phase 7: Symptom Intake & AI Pre-Summary

- **Phase ID:** `PHASE-7-INTAKE-AI`
- **Phase Strategic Objective:** Capture symptoms by voice or text in English/Hindi and turn them into a structured, consent-gated, budget-metered clinical pre-summary that the doctor will review before consulting (`FEAT-006`, `FEAT-007`).
- **Release Readiness Criteria:** Voice and text intake both captured (`intake.captured`), upload-resilient (auto-retry �-3, unusable audio prompts re-record via `intake.retry_requested`); AI pipeline transcribe→structure produces a pre-summary (`ai_job.completed`); low-confidence output is flagged "low confidence - verify" (`pre_summary.low_confidence`) and forces doctor review; `EXT-002` call timeouts ≤ 30 s and degrade gracefully (never block the loop, `ai_job.failed`); every LLM egress is consent-gated via `check_consent` + PHI-minimized (never the full record) and lands in audit (`ai_egress.recorded`); AI spend metered against `NFR-001`. See internal-modules.md §4.2 for the full event registry.

#### 1. In-Scope Modules & Features

| PRD Feature ID | Feature Name                       | Internal Module ID (Mod 6) | External Interface ID (Mod 5) |
| :------------- | :--------------------------------- | :------------------------- | :---------------------------- |
| `FEAT-006`     | Symptom Intake - Voice & Text      | `MOD-005` (Intake & AI)    | `ACT-001` (Patient)           |
| `FEAT-007`     | AI Clinical Pre-Summary Generation | `MOD-005` (Intake & AI)    | `EXT-002` (LLM/AI Provider)   |

_Also built here (verified in `PHASE-8`):_ `MOD-005` `request_rx_draft` facade for the e-prescription drafting input.

#### 2. Deferred / Out-of-Scope Items

- The rx-draft → doctor-approval flow (Phase 8).
- ASR tuning beyond the Phase 0 spike; any paid LLM tier beyond the freemium budget.

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL `intake` schema; object storage `intake/` prefix.
- **Tables / Entities Created/Modified:** `intakes` (mode voice|text, language hi|en, status Captured/Structuring/Ready for Review/Re-record), `pre_summaries` (structured fields, confidence, review state Draft/Reviewed/Final), `ai_jobs` (provider, tokens, ₹cost, status), `media_refs`, `intake_outbox`.
- **Migration Scripts:** `v6.0__init_intake.sql`.

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** `EXT-002` freemium provider key (chosen in Phase 0); monthly token/₹ budget meter, observe-and-warn (PS-10, #408 - reports against `NFR-001`, never blocks); bucket policies restricting `intake/` to `MOD-005`.
- **CI/CD Requirements:** AI pipeline tests against a mock `EXT-002` (deterministic confidence), low-confidence fallback test, budget-meter overrun test, upload-resilience test (≥ 1 Mbps, 3 retries).

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By                 | Potential Risk                                      | Mitigation Plan                                                                                                           |
| :-------------------------------------- | :-------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------ |
| `PHASE-0` (go/no-go gate)               | Hindi ASR quality below floor on low-cost tier      | No-go → text-first intake fallback; forced doctor review on low confidence                                                |
| `PHASE-2`/`PHASE-3` (identity, consent) | PHI egress to `EXT-002` violates `NFR-SEC-006`      | `check_consent` gate + PHI-minimized context + audit `egress_log`                                                         |
| `EXT-002` latency/freemium quota        | LLM outage or cost blowout inflates `NFR-001` spend | ≤ 30 s timeout, 3 retries, degrade to review path; budget meter observe-and-warn (PS-10; spend reportable, never a block) |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** `AMB-006` threshold placement; PHI-minimization boundary for `transcribe`/`structure` payloads; degradation semantics when the LLM is down mid-intake.
- **Target for `prototype`:** Voice recorder + upload-resilient intake screen (hi/en toggle).
- **Target for `to-spec` & `to-tickets`:** Scope boundary = `submit_intake`, `get_intake`, `get_pre_summary`, `mark_pre_summary_reviewed`, `request_rx_draft` (facade), AI pipeline worker + budget meter, intake PWA screen.

#### 7. Scope Deviations (Delivered Beyond Boundary)

- **`save_patient_pre_summary_edits`** (facade `intake/facade.py:532`, route `intake/adapters/routes.py:284`): Patient-side informational corrections to the AI pre-summary (US-14). This facade method was not listed in the original scope boundary above, but was delivered in Phase 7 T09 (#353) because:
  1. The pre-summary review UI (T18/T09) required a way for patients to flag perceived mistakes.
  2. The implementation is complete, tested (unit + integration), and carries no regulatory risk (patient edits are informational only; doctor review retains edit-wins authority).
  3. Removing it would regress the pre-summary review surface that was already shipped and smoke-tested.
     **Decision: keep.** The method is retained as a Phase 7 delivery that exceeded the original scope boundary. Documented here so the scope line above is understood as the _original_ boundary, not the _final_ delivered surface.
- **AI budget observe-and-warn (PS-10, #408):** deliberate deviation from spec #344's hard-stop wording ("hard stop: budget exhausted ⇒ no new AI calls") and the original `NFR-001` degrades-to-review reading. The monthly budget meter reports spend against the `ai_monthly_budget_paise` knob but never blocks an AI call; an exhausted meter is logged/reportable only and the pipeline proceeds. The SQL read path and the Settings knob stay untouched so a hard cap can be reintroduced later without a rewrite; Phase 14 builds the dashboard/alert off the same Postgres-first aggregate. Wording reconciled in ADR-0013, `ai-engineering-standards` A4/A6, system-context EXT-002, internal-modules MOD-005, the worker runbook's degradation list, and this phase's infrastructure/risk-matrix rows.

---

### 2.8 Phase 8: Care Case, Consult Handshake & E-Prescription

- **Phase ID:** `PHASE-8-CARE-RX`
- **Status:** Delivered - base build tickets #417-#425 (T00-T08) plus the review-close hardening #427-#434 (T1-T6b, #433 T7, #435 T8a). Delivered reality: a care case is born on `pre_summary.ready` (real case-birth write, idempotent under replay), close-without-prescription is a doctor operation publishing `case.closed` in the same transaction, the `pre_summary.low_confidence` forced-review flag is recorded and surfaced on case views (record-and-surface only - no handshake gate), every case/rx read and write is doctor-scoped in the facade (incl. `get_approved_prescription`), the care facade is split into `CaseConsoleFacade` + `PrescriptionFacade`, and all care mutations honour the Idempotency-Key contract. MOD-006 case + rx lifecycle, the doctor approval gate, and the cross-module event wiring of `care/adapters/__init__.py` are live on the backend; the doctor console UI and pick-a-doctor flow are delivered as the chassis insert `PHASE-8.1` (see §2.8a).
- **Phase Strategic Objective:** Orchestrate the off-platform consult handshake into an on-platform e-prescription that is only ever issued under a licensed doctor's explicit approval - the highest-regulatory-stakes slice (`FEAT-008`, `FEAT-009`).
- **Release Readiness Criteria:** Doctor marks consult complete only after a finalized pre-summary (else blocked); case moves Pre-Summary → consult-complete milestone → Prescription Pending, closing via close-without-prescription (terminal `[Case: Closed]`); AI draft produced from voice note/photo; doctor edits recorded (`edited_yn`) and approval issues the prescription timestamped + attributed; reject path recorded; **hard gate test: zero prescriptions issued without doctor approval** (`REQ-023`); `prescription.approved` event published for downstream phases.

#### 1. In-Scope Modules & Features

| PRD Feature ID | Feature Name                                   | Internal Module ID (Mod 6)    | External Interface ID (Mod 5) |
| :------------- | :--------------------------------------------- | :---------------------------- | :---------------------------- |
| `FEAT-008`     | Consult Orchestration & Off-Platform Handshake | `MOD-006` (Care Case & Rx)    | `ACT-002` (Doctor)            |
| `FEAT-009`     | E-Prescription - AI Draft & Doctor Approval    | `MOD-006` + `MOD-005` (draft) | `ACT-002`, `EXT-002`          |

#### 2. Deferred / Out-of-Scope Items

- Patient-initiated handshake (doctor-initiated baseline delivered, `CFL-003` **resolved**).
- Regulatory sign-off beyond the AI-drafting-assistant baseline (`CFL-002`/`RISK-EVAL-003` **resolved** by ADR-0015; AI drafts are a drafting assistant under the licensed doctor's authority, drafting cap two AI drafts per care case).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL `care` schema; object storage `rx_input/` prefix.
- **Tables / Entities Created/Modified:** `care_cases` (patient, doctor, pre_summary_id NOT NULL, stage, forced_review, closed_at, close_reason), `care_prescriptions` (status Draft/Doctor Reviewed/Approved & Issued/Fulfilled, issued_at, attributed_doctor), `care_rx_items` (name, dose, duration), `care_rx_approvals` (doctor_id, edited_yn, decision, reason, verification_declaration boolean), `care_doctor_inputs` (voice_note/photo refs), `care_outbox`.
- **Migration Scripts:** `v8_0__init_care` (alembic `145ca8587d12`), `v8_1__care_consult_complete` (alembic `384cef07d101`) - delivered originally; `v8_2__care_vocabulary_hardening` (alembic `ee3394de5a38`) - review-close T1 (#427): drops `consult_complete` as a case stage and `approved` as a prescription status, converts `verification_declaration` to a boolean, makes `pre_summary_id` NOT NULL, adds `forced_review` (false default).

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** Doctor channel (ACT-002) route group in the shared Next.js deploy; object storage `rx_input/` for doctor media.
- **CI/CD Requirements:** Case-state-machine tests (incl. pre-summary-required gate), approval-gate hard test, doctor-RBAC tests, audit of issuance/rejection.

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By       | Potential Risk                                                | Mitigation Plan                                                                       |
| :---------------------------- | :------------------------------------------------------------ | :------------------------------------------------------------------------------------ |
| `PHASE-7` (pre-summary)       | AI-drafted prescription regulatory exposure (`RISK-EVAL-003`) | Doctor approval gate before issuance (hard test); compliance note carried to Phase 14 |
| `PHASE-3` (consented history) | Drafting reads history without consent                        | `read_consented_history` gated by `check_consent`                                     |
| Open `CFL-002`                | Baseline posture changes later                                | Build draft/edit/approve seam so a stricter gate slots in without redesign            |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** `CFL-002`/`RISK-EVAL-003` regulatory posture of AI drafts; `CFL-003` handshake initiator; the edit-then-approve audit trail.
- **Target for `prototype`:** Doctor review/approve screen (voice note + photo input, editable draft items, approve/reject).
- **Target for `to-spec` & `to-tickets`:** Scope boundary = `mark_consult_complete`, `list_doctor_cases`, `submit_doctor_input`, `approve_prescription`, `reject_prescription`, `get_approved_prescription`, case/rx state machines.

---

### 2.8a Phase 8.1: Doctor Console UI & Pick-a-Doctor

- **Phase ID:** `PHASE-8.1-DOCTOR-CONSOLE` (chassis insert; mirrors the `PHASE-2.5`/`PHASE-2.6` insert precedent)
- **Status:** Delivered. Original spec shipped via issue #438 (2026-09-15); the PHASE-8.1-completion delivery (issue #479, tickets #480-#495) landed patient profile persistence, prescription entry end-to-end, the doctor console Cases tab + surface parity, and the patient Find/Inbox nav on top of the #438 seams, with the docs closeout #491 recording the delivered reality. The doctor-console/profiles batch (issue #529, tickets #530-#549) then delivered the two items this phase had deferred - the doctor **Patients** and **Profile** console tabs - together with the `health_background` consent scope, the private profile-media store, and the patient health background; see §8.
- **Phase Strategic Objective:** Complete the patient-to-doctor handoff by delivering the pick-a-doctor step (filtered verified directory, consent-at-pick, atomic `MOD-004` grant) and the doctor console (review queue, case workspace, prescription workflow) on top of the delivered `PHASE-8` backend seams; six small backend deltas close remaining read/write gaps so the full consult loop is reachable from a browser.
- **Release Readiness Criteria:** Patient picks exactly one doctor from a filtered, verified list (suggested specialty from symptoms, fee displayed or "fee not set"), consent sheet records the pick and the consent grant atomically, pre-summary reads as assigned-partner-scoped thereafter; doctor console shows review queue (low-confidence first) and open care cases, doctor reads full pre-summary content, low-confidence review finalizes in one action, doctor drafts/edits/approves/rejects prescription with verification declaration, doctor sets consultation fee; all new screens bilingual (en/hi).

#### 1. In-Scope Modules & Features

No new PRD feature - frontend chassis insert delivering the doctor console UI and patient pick-a-doctor step, anchored to `FEAT-008` (consult handshake) and `FEAT-009` (e-prescription) frontend surfaces, plus six backend deltas that close remaining read/write gaps.

| PRD Anchor              | Scope                                                                                     | Internal Module ID                                | External Interface ID                   |
| :---------------------- | :---------------------------------------------------------------------------------------- | :------------------------------------------------ | :-------------------------------------- |
| `FEAT-008` / `FEAT-009` | Pick-a-doctor step, doctor console (queue + case workspace + rx workflow), backend deltas | `MOD-006` (additive), `MOD-004` (consent-at-pick) | `ACT-001` (Patient), `ACT-002` (Doctor) |

#### 2. Deferred / Out-of-Scope Items

- Patient-facing case status page (deferred to Phase 14 channel work).
- Doctor "Patients" and "Profile" console tabs (visible only as "coming soon") - **no longer deferred: delivered by the doctor-console/profiles batch (#529, tickets #539-#543).**
- Ratings, reviews, slots, availability calendars, appointment booking.
- Fee tiers, insurance handling, consultation billing.
- Browser end-to-end (Playwright) coverage for these flows - unit and route seams only.
- Any change to the consented-history read itself; the console only consumes the existing read.

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** none under the original #438 spec (six additive backend deltas only); the PHASE-8.1-completion delivery (#479) added `iam_patient_profiles` (profile-completion persistence, MOD-001) and consumed the new `care_doctor_inputs` rows plus the added `care_rx_items.frequency` / `care_prescriptions.attributed_doctor` columns. The doctor-console/profiles batch (#529) added four further migrations, taking the head to `v8.14`: `v8.11` (extend the `consent` record-scope CHECK constraints with `health_background`), `v8.12` (`health.health_background_snapshots`), `v8.13` (`health.health_background_metrics`), `v8.14` (private doctor profile fields incl. `partner_profiles.photo_ref`).
- **Backend deltas:**
  - Patient doctor-pick write: patient-scoped endpoint accepts chosen partner id against an intake, records choice and consent grant atomically, pre-summary reads as assigned-partner-scoped thereafter.
  - Review queue read: doctor-scoped endpoint lists pre-summaries assigned to the calling doctor that await review, low-confidence first.
  - Doctor pre-summary read: doctor-scoped read returning full pre-summary content (structured summary, symptoms, confidence flag, review state) to an assigned doctor.
  - Low-confidence one-action finalize: review action changes so a doctor's attributed review of a low-confidence pre-summary reaches `final` in the same action instead of stopping at `reviewed`.
  - Working prescription read: doctor-scoped read returning the current in-progress prescription revision for a case (draft, reviewed, or rejected).
  - Consultation fee: nullable fee added to partner profile, exposed on directory entry and verified-safe provider profile projection, settable by the doctor through a partner-scoped update endpoint.
- **Migration Scripts:** none.

#### 4. Infrastructure, DevOps & Environment Targets

- Doctor channel (ACT-002) route group in the shared Next.js deploy; intake client gains queue read, pre-summary read, and patient pick write.
- Care-plan API client module added alongside existing per-module clients; every care mutation sends the existing idempotency-key contract header.
- i18n: new copy in shared bilingual dictionary under a new `doctorConsole` block plus pick-step additions; en/hi parity test covers new strings.

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By       | Potential Risk                                                      | Mitigation Plan                                                                          |
| :---------------------------- | :------------------------------------------------------------------ | :--------------------------------------------------------------------------------------- |
| `PHASE-8` (backend seams)     | Pick-a-doctor depends on delivered consent and case-birth seams     | Six backend deltas close remaining gaps; existing seams consumed, not replaced           |
| `PHASE-6` (directory search)  | Pick-a-doctor reuses the verified directory; directory must be live | Pick screen filters over the existing verified-only directory entry projection           |
| `MOD-004` (consent lifecycle) | Consent-at-pick must be atomic with the doctor choice               | Single transaction records pick + consent grant; existing `check_consent` gate unchanged |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for `prototype`:** executed as `PROTO-PHASE-8.1` per the insert precedent (gitignored, never committed).
- **Target for `to-spec` & `to-tickets`:** delivered as tickets #438/#439 and siblings; scope boundary = pick-a-doctor step, doctor console (queue, case workspace, prescription workflow), six backend deltas, bilingual copy. No application code outside the frontend doctor channel and intake client.

#### 7. Delivery Notes - PHASE-8.1-completion (issue #479)

- **Tickets #480-#495 landed on top of the #438 seams.** Consent-at-pick now records `consultations`, `prescriptions`, and `health_background` standing grants atomically with the doctor assignment (#480, widened to three scopes #663); profile-completion data persists via `iam_patient_profiles` + `PUT/GET /v1/me/profile`, with the gate/nudges/dashboard hydrating from it (#482/#488); doctor voice/photo input reaches the `care_doctor_inputs` seam via the `rx_input` storage prefix (#481/#490); AI-draft gating surfaces distinct error codes (#487); the rx editor gained the frequency column, "N items edited by you" tracker, and issuing-doctor reg-no attribution (#486/#494/#495); review-queue cards show patient name/age, intake snippet, waiting time, and section count (#489); the doctor console Cases tab is live at `/doctor/cases` with workspace parity (inner tabs, original transcript, audio playback - #483/#484); `/patient/find` is a real authed directory-browse page and Inbox/Bookings stay coming-soon (#485).
- **D-E documented no-change:** the doctor-console history panel's "No consented history available for this patient" empty state is correct behaviour, not a consent failure. Granted scopes pass `check_consent`; the timeline is legitimately empty until `report.filed`, `prescription.issued` / `prescription.delivered`, or `settlement.recorded` fires. A denied consent renders the error state, never this message. Recorded for the UI in `docs/design/ui-blueprint.md` §6.2(b); no code change (see #479 D-E, #483 handoff).
- **Preserved semantics:** the drafting cap (max two AI drafts), revision-freeze approval, verification declaration, and `edited_yn` derivation are untouched; real-provider `draft_rx` stays out of scope (the mock provider remains the demo path).

#### 8. Delivery Notes - doctor-console/profiles batch (issue #529)

- **Status: Delivered** (2026-09-24), tickets #530-#549. It is a maintenance-grade pass over delivered surfaces, not a new build phase, and it closed out with #550, which reconciled the glossary, ADRs 0018-0020, and the registries below against what actually shipped.
- **Module/feature surface.** The batch touches: `MOD-001` (patient profile photo key + upload/stream/remove surface, `/v1/me/photo`), `MOD-002` (private doctor profile and photo on the single partner record, `v8.14`), `MOD-003` (the patient-authored health background snapshot and height/weight series in the `health` schema, plus the access-history writes the console causes), `MOD-004` (the new `health_background` consent scope and the first-save auto-grant, ADR-0018), `MOD-006` (care cases consumed by the Patients derivation), the `profile-media` storage adapter for the private `profile-media` bucket (`patient/`, `doctor/` prefixes, encrypted, ADR-0020), and the greenfield facade-only console seam `MOD-012` (`modules/doctor`) - the derived doctor Patients list, the section-gated patient detail, and the consent-gated patient photo stream (ADR-0019). **Correction to the groundwork note:** the health background is owned by `MOD-003`, not `MOD-001` - it is patient-authored data in the `health` schema, never a care-generated record entry.
- **Per-ticket delivery.** #530 vocabulary + ADRs 0018-0020; #531 `health_background` scope (`v8.11`); #532 profile-media adapter; #533 patient photo surface; #534 health background snapshot with first-save acknowledgment (`v8.12`); #535 height/weight series (`v8.13`); #536/#537 the shared login done screen (patient, then doctor); #538 doctor account avatar + redesigned sidebar; #539 the derived Patients list API; #540 the consent-gated patient detail + photo reads; #541 the live Patients page, gated detail view, and mobile tab; #542 the private doctor profile; #543 the doctor Profile page with the moved fee editor; #544-#547 the doctor landing, cases list, case workspace, and review screen restyled to the patient-shell visual language; #548 the patient profile Identity/Health background/Settings zone rebuild; #549 the health background zone with its one-time first-save consent.
- **Frontend surface.** Both login done screens (countdown + fallback button), doctor chrome (avatar, live Patients/Profile nav, redesigned collapsed sidebar with logout), patient profile three-zone rebuild, doctor profile + fee editor, and the professional doctor UI rebuild of landing/cases/workspace/review. All new copy is bilingual (en/hi) via the typed dictionary; desktop + mobile verified per screen. The doctor console routes are `/doctor/patients`, `/doctor/patients/{patientId}`, and `/doctor/profile`; the patient zones (identity, health background, settings, photo) are in-page surfaces on `/patient/profile`, not separate routes.
- **Vocabulary/decisions are settled here:** the batch glossary terms (`care loop`, `health background`, `doctor patients list`, `first-save acknowledgment`, `profile media`, `patient detail section`, extended `record scope`) and ADRs 0018-0020 live in `CONTEXT.md` and `docs/adr/`; the seams are registered in `internal-modules.md` §3.12/§3.13, §4.1, §4.2, and §5.
- **No new events.** The batch adds no event names: the console seam is read-side, photos ride the storage adapter, and the new scope rides the existing `consent.*` and `record.*` lifecycle.

---

### 2.9 Phase 9: Diagnostics Booking & Report Match/Filing

- **Phase ID:** `PHASE-9-DIAGNOSTICS`
- **Phase Strategic Objective:** Let patients book diagnostics (home pickup / partner lab / direct fallback) and guarantee a lab report is matched to its order and patient before it ever touches the record - the `KPI-003` zero-mis-attachment slice (`FEAT-010`, `FEAT-011`).
- **Release Readiness Criteria:** Booking on-platform (home pickup / pickup point) routed to an activated lab; direct patient-to-lab fallback recorded; sample-collected → result-pending transitions; upload (lab or patient) matched via order-ID + patient confirmation; mismatch is rejected visibly and never filed; matched report filed into the patient's record via event; **mis-attachment E2E test = 0**; upload scanning at the edge; `report.filed` / `report.rejected_mismatch` events published.

#### 1. In-Scope Modules & Features

| PRD Feature ID | Feature Name                                | Internal Module ID (Mod 6) | External Interface ID (Mod 5) |
| :------------- | :------------------------------------------ | :------------------------- | :---------------------------- |
| `FEAT-010`     | Diagnostics Booking & Sample Pickup         | `MOD-007` (Diagnostics)    | `ACT-001`, `ACT-003` (Lab)    |
| `FEAT-011`     | Lab Report Filing & Wrong-Upload Protection | `MOD-007` (Diagnostics)    | `ACT-001`, `ACT-003`          |

#### 2. Deferred / Out-of-Scope Items

- Lab-report baseline parsing (`REQ-026` - filing only at launch).
- Critical-value escalation (`REQ-033` - interpretation left to patient/doctor).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL `diagnostics` schema; object storage `reports/` prefix.
- **Tables / Entities Created/Modified:** `diagnostic_orders` (patient, lab, mode home|pickup_point|direct, state), `sample_pickups`, `lab_reports` (status, matched, filed), `report_uploads` (uploader_type lab|patient, checksums), `upload_matches` (match_method), `diagnostics_outbox`.
- **Migration Scripts:** `v8.0__init_diagnostics.sql`.

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** Upload scanning hook at the edge (`NFR-SEC-004`); object-storage prefix `reports/` restricted to `MOD-007`.
- **CI/CD Requirements:** Match-before-file hard test, mismatch-reject test, order state-machine tests, upload scanning + size/content-type validation tests.

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By                    | Potential Risk                                            | Mitigation Plan                                                                  |
| :----------------------------------------- | :-------------------------------------------------------- | :------------------------------------------------------------------------------- |
| `PHASE-5` (activated lab partner)          | Wrong report attached to wrong patient (`RISK-002`, high) | Order-ID binding + patient confirmation before filing; 0-mis-attachment KPI test |
| `PHASE-3` (record filing via event)        | Direct write into `health` breaks isolation               | `MOD-007` publishes `report.filed`; `MOD-003` consumes and files                 |
| Open `GAP-004`/`GAP-008` (match mechanism) | Matching rule change                                      | Match seam abstracted behind `upload_matches.match_method`                       |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** `GAP-004`/`GAP-008` matching semantics (order-ID + patient confirmation), mismatch UX, and the re-upload path.
- **Target for `prototype`:** Upload + match-confirmation flow for lab and patient; mismatch error state.
- **Target for `to-spec` & `to-tickets`:** Scope boundary = `book_diagnostic`, `confirm_pickup`, `collect_sample`, `upload_report`, `confirm_report_match`, `get_order`, report filing event flow.

---

### 2.10 Phase 10: Pharmacy Fulfillment & Delivery

- **Phase ID:** `PHASE-10-FULFILLMENT`
- **Phase Strategic Objective:** Route approved e-prescriptions to the patient's chosen/nearest chemist and track zero-inventory fulfilment, with the patient always deciding on out-of-stock and delivery failures so care never silently stalls (`FEAT-012`, `FEAT-013`).
- **Release Readiness Criteria:** Approved rx routed (chosen|nearest); chemist prepares → out-for-delivery → delivered with status events; out-of-stock notifies patient who chooses partial or cancel; delivery/pickup failure offers off-platform vs platform retry, choice recorded; every event published for notifications (sent in Phase 13); fulfilment success rate tracked (KPI-002); partner response latency measured (KPI-008 input).

#### 1. In-Scope Modules & Features

| PRD Feature ID | Feature Name                             | Internal Module ID (Mod 6)       | External Interface ID (Mod 5) |
| :------------- | :--------------------------------------- | :------------------------------- | :---------------------------- |
| `FEAT-012`     | Medicine Fulfillment Routing             | `MOD-008` (Pharmacy Fulfillment) | `ACT-004` (Chemist)           |
| `FEAT-013`     | Out-of-Stock & Delivery-Failure Handling | `MOD-008` (Pharmacy Fulfillment) | `ACT-001`, `ACT-004`          |

#### 2. Deferred / Out-of-Scope Items

- Time-bound partner-action SLA (open `GAP-007` - no commitment time; latency measured).
- Geofenced auto-routing to the nearest chemist (route_basis supports both chosen and nearest).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL `fulfillment` schema.
- **Tables / Entities Created/Modified:** `fulfillment_orders` (rx_id, chemist_id, route_basis, state), `fulfillment_events` (preparing/out_for_delivery/delivered), `out_of_stock_items` (item_ids), `patient_choices` (partial|cancel, off_platform|platform), `fulfillment_outbox`.
- **Migration Scripts:** `v9.0__init_fulfillment.sql`.

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** Chemist channel (ACT-004) route group in the shared Next.js deploy.
- **CI/CD Requirements:** Fulfilment state-machine tests (incl. partial/cancel branches), patient-choice recording tests, routing-gate test (approved rx only).

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By            | Potential Risk                  | Mitigation Plan                                                                                        |
| :--------------------------------- | :------------------------------ | :----------------------------------------------------------------------------------------------------- |
| `PHASE-8` (approved rx via facade) | Chemist works a non-approved rx | `get_approved_prescription` gate via `MOD-006` facade; state machine starts only from `[Rx: Approved]` |
| Open `GAP-007`                     | No SLA → perceived stall        | Patient always notified + chooses; latency recorded for `KPI-008`                                      |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** `GAP-007` partner-SLA stance; out-of-stock partial/cancel semantics; delivery-failure retry-path rules.
- **Target for `prototype`:** Chemist fulfilment status console + patient choice dialogs (partial vs cancel, off-platform vs platform retry).
- **Target for `to-spec` & `to-tickets`:** Scope boundary = `route_prescription`, `update_fulfillment`, `report_out_of_stock`, `record_patient_choice`, `report_delivery_failure`, `record_retry_path`.

---

### 2.11 Phase 11: Settlement, Cancellations & Refunds

- **Phase ID:** `PHASE-11-SETTLEMENT`
- **Phase Strategic Objective:** Record direct cash/UPI settlement outcomes (the primary path), support the platform-facilitated UPI exception on a fraud-risk signal, and keep cancellations/refunds entirely partner-direct - the platform holds no funds and processes no refunds (`FEAT-016`, `FEAT-017`).
- **Release Readiness Criteria:** Direct settlement outcome recorded (`settlement_recorded`); facilitated path only when both parties opt in + risk signal, with `EXT-004` initiation + HMAC-verified, idempotent webhook (no double charge; replay-safe); gateway unavailable → fallback to direct cash/UPI with a risk note; cancellation policy displayed before booking; cancellation → `[Order: Cancelled]` → partner-direct refund recorded; `RISK-001` mitigated by direct-payment-primary posture.

#### 1. In-Scope Modules & Features

| PRD Feature ID | Feature Name            | Internal Module ID (Mod 6) | External Interface ID (Mod 5)         |
| :------------- | :---------------------- | :------------------------- | :------------------------------------ |
| `FEAT-016`     | Settlement & Payments   | `MOD-009` (Settlement)     | `ACT-001/003/004`, `EXT-004` (UPI GW) |
| `FEAT-017`     | Cancellations & Refunds | `MOD-009` (Settlement)     | `ACT-001`                             |

#### 2. Deferred / Out-of-Scope Items

- Partner-issued receipts / reconciliation detail beyond recording (open `GAP-010`).
- Fraud-risk trigger tuning beyond the baseline (open `AMB-004`/`CFL-001` - opt-in + risk signal).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL `settlement` schema.
- **Tables / Entities Created/Modified:** `settlements` (order_ref, type cash|upi|platform_facilitated, amount_paise, status), `payment_intents` (idempotency_key, payment_ref, upi status), `webhook_events` (HMAC-verified, dedupe on payment_ref), `cancellations` (cancelled_by), `refund_records` (partner-direct), `cancellation_policies` (per partner/service), `settlement_outbox`.
- **Migration Scripts:** `v10.0__init_settlement.sql`.

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** `EXT-004` sandbox credentials + HMAC webhook secrets; webhook endpoint hardening (signature verify, idempotency).
- **CI/CD Requirements:** Webhook replay/dedupe tests, idempotency-key test (no double charge), HMAC-signature-verification test, cancellation-policy-display test.

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By             | Potential Risk                             | Mitigation Plan                                                                              |
| :---------------------------------- | :----------------------------------------- | :------------------------------------------------------------------------------------------- |
| `PHASE-8`/`PHASE-9` (order context) | Double charge / payment fraud (`RISK-001`) | Idempotency key per order; direct cash/UPI primary; facilitated only on opt-in + risk signal |
| `EXT-004` gateway outage            | Facilitated path unavailable               | Fallback to direct cash/UPI with risk note (PRD §5.2)                                        |
| Open `AMB-004`/`CFL-001`            | Risk-trigger tuning                        | Trigger as config; audit every facilitated case                                              |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** `AMB-004`/`CFL-001` fraud-risk trigger; `GAP-010` receipt/reconciliation posture; webhook replay-safety guarantees.
- **Target for `prototype`:** Cancellation-policy display at booking; settlement outcome confirmation UX.
- **Target for `to-spec` & `to-tickets`:** Scope boundary = `record_settlement`, `initiate_facilitated_payment`, `get_cancellation_policy`, `cancel_order`, `record_partner_refund`, UPI webhook consumer.

---

### 2.12 Phase 12: Chronic Care Loop - Metrics & Follow-Ups

- **Phase ID:** `PHASE-12-CHRONIC-CARE`
- **Phase Strategic Objective:** Turn the platform into a continuous-care differentiator - daily BP/sugar logging stored in the longitudinal record, out-of-range surfacing with **no automated clinical action**, and follow-up plans that emit re-test nudges (`FEAT-018`).
- **Release Readiness Criteria:** Enrolled patient logs BP and/or sugar; values persist in the record and render on the tracking view; out-of-range values stored + surfaced, no automated clinical action (`REQ-033`); follow-up plans (30d/90d) evaluate and emit `follow_up.due` events; `metric.logged` / `metric_out_of_range` / `follow_up.due` events published (consumed by Phase 13).

#### 1. In-Scope Modules & Features

| PRD Feature ID | Feature Name                        | Internal Module ID (Mod 6)                              | External Interface ID (Mod 5) |
| :------------- | :---------------------------------- | :------------------------------------------------------ | :---------------------------- |
| `FEAT-018`     | Chronic Metric Logging & Follow-Ups | `MOD-003` (LHR) + `MOD-010` (Notify, scheduling inputs) | `ACT-001` (Patient)           |

#### 2. Deferred / Out-of-Scope Items

- WhatsApp nudges/dosage reminders (Phase 13).
- On-platform doctor Q&A as the follow-up counterparty (open `CFL-004`/`AMB-005` - self-service baseline).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL `health` schema (extension).
- **Tables / Entities Created/Modified:** `chronic_metrics` (patient_id, metric_type bp|sugar, value, out-of-range flag, timestamp), `follow_up_plans` (type 30d|90d, due timestamps), `health_outbox` (reuse).
- **Migration Scripts:** `v11.0__chronic_metrics.sql`.

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** Follow-up due-eval job in the async worker (APScheduler cron).
- **CI/CD Requirements:** Metric-logging state-machine tests, out-of-range surfacing tests, follow-up due-eval + event-emission tests.

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By           | Potential Risk                        | Mitigation Plan                                                   |
| :-------------------------------- | :------------------------------------ | :---------------------------------------------------------------- |
| `PHASE-3` (health schema, record) | Low weekly engagement (KPI-005)       | Nudges in Phase 13; out-of-range surfacing keeps the loop visible |
| Open `CFL-004`/`AMB-005`          | Follow-up counterparty decision later | Self-service baseline; seam for re-booking/doctor Q&A             |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** `CFL-004`/`AMB-005` follow-up counterparty; safe-range surfacing without clinical-action creep (`REQ-033`).
- **Target for `prototype`:** Daily BP/sugar logging + tracking view on the patient PWA.
- **Target for `to-spec` & `to-tickets`:** Scope boundary = `log_metric`, `get_follow_up_plan`, follow-up due-eval job, `follow_up.due` event. No WhatsApp sends.

---

### 2.13 Phase 13: WhatsApp Notifications

- **Phase ID:** `PHASE-13-NOTIFICATIONS`
- **Phase Strategic Objective:** Deliver dosage reminders and 30/90-day re-test nudges on WhatsApp in the patient's language - **notifications only**, no interaction or transaction there (`REQ-035`) - with signed delivery callbacks and graceful failure (`FEAT-019`).
- **Release Readiness Criteria:** Templates (dosage_reminder, retest_30, retest_90; hi/en) configured against `EXT-003`; scheduling from rx dosage schedules + `follow_up.due`; send → delivery-status callback (signature-verified) → Delivered/Failed; failure logged, retried at next slot, repeated failure prompts number confirmation; **inbound non-template messages never trigger clinical/transactional workflows** (hard test); in-app inbox mirrors sends; every send recorded in audit.

#### 1. In-Scope Modules & Features

| PRD Feature ID | Feature Name           | Internal Module ID (Mod 6) | External Interface ID (Mod 5)                |
| :------------- | :--------------------- | :------------------------- | :------------------------------------------- |
| `FEAT-019`     | WhatsApp Notifications | `MOD-010` (Notifications)  | `ACT-001`, `EXT-003` (WhatsApp Business API) |

#### 2. Deferred / Out-of-Scope Items

- WhatsApp-first patient channel (`REQ-040`, `[FUTURE]`).
- Transactional/interactive WhatsApp flows (explicitly excluded by `REQ-035`).

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL `notify` schema.
- **Tables / Entities Created/Modified:** `notifications` (type dosage|retest_30|retest_90|in_app, channel wa|inapp, status), `notification_schedules` (due timestamps), `delivery_logs` (message_id, status, error_code), `notify_outbox`.
- **Migration Scripts:** `v12.0__init_notify.sql`.

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** `EXT-003` sandbox/test number + India DLT template registration; webhook signature-verification secrets; APScheduler cron for nudges.
- **CI/CD Requirements:** Template-parameter tests, callback-signature-verification test (bad signature rejected), notification-only posture test (non-template inbound ignored), failure-retry + number-confirm tests.

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By                              | Potential Risk                       | Mitigation Plan                                                              |
| :--------------------------------------------------- | :----------------------------------- | :--------------------------------------------------------------------------- |
| `PHASE-8` (rx schedules), `PHASE-12` (follow_up.due) | DLT/template approval delays         | Start sandbox + template submission early; template content frozen           |
| `EXT-003` rate limits / delivery failure             | Notifications silently dropped       | Failure logged + retry next slot + number-confirmation prompt                |
| Inbound callback abuse                               | Forged callbacks flip delivery state | Signature verification (`NFR-SEC-005`) + idempotent delivery-status handling |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** `REQ-035` notifications-only boundary (what a callback must never do); retry/backoff policy; number-confirmation flow.
- **Target for `prototype`:** Template delivery rendering (hi/en) + in-app inbox.
- **Target for `to-spec` & `to-tickets`:** Scope boundary = `schedule_notification`, `send_now`, `list_inbox`, `mark_read`, EXT-003 webhook consumer, scheduler jobs.

---

### 2.14a PHASE-14A: Observability & Monitoring Platform

- **Phase ID:** `PHASE-14A-OBSERVABILITY`
- **Phase Strategic Objective:** Stand up a production monitoring system around the delivered care loop so the operator can observe, alert on, and act on it - structured JSON logs, Sentry error tracking, OpenTelemetry traces/metrics exported to Grafana Cloud, Langfuse AI spans, and a Postgres `observability` schema as the system of record - on free tiers only (`NFR-001`, no new recurring spend).
- **Release Readiness Criteria:** every vendor client is env-gated and no-ops when unconfigured, so local dev/CI boot unchanged; logs are queryable, structured and PHI-free with a `trace_id` on every line; a trace spans API → outbox → worker; AI spend is priced against a real table (no longer `0`) and reported against `NFR-001`/`KPI-007`; the operator Observability tab shows overview, cost, usage, quality, latency and health panels from real aggregates plus an inline alert feed; the nightly rollup is idempotent and re-run safe; no aggregation crosses a schema boundary (`ADR-0003`); CI builds the gates both on and off so the no-op path cannot rot.
- **Carved from:** the old `PHASE-14` "End-to-End Integration, Observability & Release Readiness". The observability slice was pulled forward to the current build point (Phase 8 + the doctor-console batches), because it depends only on what already exists; the remaining release gate is retitled `PHASE-14B` (§2.14). Plan: `docs/plans/plan-phase14-observability.md`; decisions `ADR-0024` (topology + free-tier vendors), `ADR-0025` (`MOD-013` + `observability` schema), `ADR-0026` (OpenTelemetry adoption).
- **Batch 3 (`#717`):** the phase's second delivered slice - Business, Reliability and Product analytics, plus the operator console IA redesign. It added no new module and no new schema - the ten Batch 3 tables land in the existing `observability` schema (§3) - and it reads only events in the `docs/architecture/internal-modules.md` §4.2 registry: most were already registered, and the three Batch 3 published itself (`ai_job.queued`, `intake.doctor_assigned`, `intake.composer_opened`) are now registered too. The producer-side tickets (#719-#722 and #729) land in `MOD-005`; the rest in `MOD-013`. Decisions `ADR-0027` (event-carried doctor attribution), `ADR-0028` (product analytics in the system of record), `ADR-0029` (console/Grafana split + the cardinality firewall), `ADR-0030` (SLOs and symptom alerting), `ADR-0031` (accepted risk).

#### 1. In-Scope Modules & Features

No new `FEAT-xxx` - this phase is operator-facing telemetry over already-delivered features, plus one new module. Batch grouping below mirrors the plan §12 ticket list (Batch-1 tickets #693-#716) and the plan §12.1 list (Batch-3 tickets #718-#757).

| PRD Anchor                                            | Scope                                                                                           | Internal Module ID                          | External Interface ID                         |
| :---------------------------------------------------- | :---------------------------------------------------------------------------------------------- | :------------------------------------------ | :-------------------------------------------- |
| `FEAT-007` + `NFR-001` (AI cost floor, `KPI-007`)     | Real AI pricing, budget meter, cost/usage/quality aggregates, nightly rollup                    | `MOD-013` (new), `MOD-005` (additive)       | `EXT-002` (LLM/AI), `EXT-005` (Langfuse)      |
| `NFR-003` (performance, `KPI-008`)                    | OTel traces/metrics, Sentry errors, uptime probe, latency percentiles                           | `MOD-013` (reads), app/worker wiring        | `EXT-006` (Grafana Cloud), `EXT-007` (Sentry) |
| `NFR-SEC` / `NFR-D01` (security & guardrails signals) | PHI scrub in logs/Sentry/spans, audit-tamper alerting, auth-failure and egress signals          | `MOD-013` (reads), `MOD-011` (reads)        | `EXT-005`/`006`/`007`                         |
| `FEAT-015` (operator console)                         | Operator Observability tab: overview, cost, usage, quality, latency, health, alerts, deep-links | `MOD-013` (read APIs), `MOD-002` (operator) | `ACT-005` (Operator)                          |

Batch-1 scope (plan §12, issue ids in brackets):

| Batch                | Tickets                                                                                                                                                                                                                                                                                                      |
| :------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A - foundations      | Settings gates [#693], structlog JSON logging + redaction [#694], trace-context propagation API → outbox → worker [#695], Sentry + PHI scrub + release tracking [#696], OTel SDK + request-path instrumentation [#697], OTel dispatcher/scheduler instrumentation + metrics + cache counters [#698]          |
| B - AI & aggregates  | AI pricing table [#699], Langfuse singleton wiring + PHI-free spans [#700], `MOD-013` scaffold + `v9_0__init_observability` [#701], event consumer + idempotency ledger [#702], remaining subscriptions → business rollup + audit-tamper alerts [#703], rollup engine [#704], nightly rollup workflow [#705] |
| C - operator surface | Read APIs + RBAC [#706, #707], Observability tab + charts + nav [#708, #709], deep-links + alert feed [#710]                                                                                                                                                                                                 |
| D - docs             | ADRs + vendor entries [#711], `MOD-013` spec + matrix rows [#713, #715, #716], this roadmap/standards/deployment/`CONTEXT` reconciliation [#714]                                                                                                                                                             |
| E - review           | Combined review + E2E [#712]                                                                                                                                                                                                                                                                                 |

Batch-3 scope (plan §12.1, issue ids in brackets) - the producer-side tickets (#719-#722 and #729) land in `MOD-005`, the rest in `MOD-013` and the `observability` schema, and it reads only the events registered in `docs/architecture/internal-modules.md` §4.2 - the three it published itself included:

| Wave                                             | PRD Anchor                                   | Tickets                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| :----------------------------------------------- | :------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wave 1 - Identity and capture foundation         | `FEAT-007`, `NFR-001`                        | Fixtures [#718], AI job events carry patient/nullable doctor/trace [#719], care-attributed event at doctor selection [#720], composer-opened funnel step [#721], draft-leg metering [#722], attribution tables + per-job AI spend [#723], care-attribution edge [#724], daily per-actor aggregate [#725], gateway error capture [#726], per-minute HTTP counter [#727], degraded provider board [#728], queue depth and oldest age [#729]  |
| Wave 2 - Business, reliability and product reads | `FEAT-007`, `NFR-001`, `FEAT-015`, `NFR-003` | Live error feed [#730], business period spend/cap/burn [#731], business unit metrics and attribution [#732], cost-outlier alert [#733], reliability alert kinds + auto-resolve [#734], alert acknowledgement [#735], parameterised deep-links [#736], business page [#737], reliability page [#738], product event ledger + funnel registry [#739], funnel read [#740], active users [#741], retention cohorts [#742], product page [#743] |
| Wave 3 - Operator console IA                     | `FEAT-015`                                   | Nav-config children + prefix-matched parent active state [#744], sidebar groups with the Observability disclosure [#745], mobile bottom bar + More sheet [#746], sub-navigation replaces the panel strip [#747]                                                                                                                                                                                                                            |
| Wave 4 - Vendor assets and evaluation            | `NFR-003`, `FEAT-007`                        | Grafana dashboards/datasource/alert rules as repo files [#748], OTel collector as the cardinality firewall [#749], Langfuse daily batch pull [#750], code evaluators over a synthetic golden dataset [#751], annotation queue fed by doctor review outcomes [#752], new config gates + CI gate-job coverage [#753]                                                                                                                         |
| Wave 5 - Closeout                                | -                                            | Design records, SLOs and the accepted-risk record [#754], docs reconciliation [#755], E2E across the redesigned sidebar [#756], combined review + fixes [#757]                                                                                                                                                                                                                                                                             |

#### 2. Deferred / Out-of-Scope Items

- The full-loop E2E suite and the launch/restore release gate (`PHASE-14B`) - they cannot run until Phases 9-13 exist.
- Operator tiering (`operator_tier` schema, JWT claim, tier RBAC) - still deferred after Batch 3 (plan §13). Batch 3 shipped the console IA, not the tier model.
- Security & Guardrails monitoring beyond the Batch-1 foundations: CSP report-only + report-uri collector, XSS sanitizer, auth-failure/lockout and consent/rate-limit anomaly detectors, webhook-signature-failure monitoring, prompt-injection heuristics, alert routing (plan §10/§13) - still deferred after Batch 3. Batch 3's reliability work is symptom alerting over the `observability` schema, which is a different thing.
- Evals, part two: LLM-as-judge (completeness, confidence calibration, rx-draft accuracy), judge-vs-human agreement, and the richer dataset workflow on top of the golden dataset and the annotation queue - still deferred after Batch 3 (plan §13). The Langfuse daily batch pull, the code evaluators and the annotation queue landed in Batch 3 (#750-#752) - the last two in the `observability` schema, not in the vendor - so `MOD-013`'s `observability_evaluation_scores` makes the rest additive.
- Business-metric dashboards populated by Phases 9-13 data - still deferred after Batch 3 (plan §13). The Business and Product lenses (#731-#743) are delivered over today's events; the Phases 9-13 population is outstanding because those phases do not exist.
- Settings tab (AI config, notification config, feature flags, user management) - still deferred after Batch 3 (plan §13); `operator/observability/settings` is a placeholder destination, not a settings surface.

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL `observability` schema (telemetry only - not a domain bounded context), registered as the twelfth `MODULE_SCHEMAS` entry (`ADR-0025`).
- **Tables / Entities Created/Modified:** `observability_ai_usage_daily`, `observability_ai_cost_budget`, `observability_ai_provider_health`, `observability_business_daily`, `observability_alert_events`, `observability_rollup_runs`, plus the standard `observability_outbox` / `consumed_events` plumbing. Batch 3 added `observability_ai_job_spend` (the per-job spend source), `observability_care_attribution_edges` (one edge per intake), `observability_attribution_daily` (the per-actor aggregate, with nullable `revenue_paise`/`tier_key`), `observability_error_events` (the fingerprint-collapsed error stream), `observability_http_minute` (the per-minute per-route counter), `observability_product_events` (the product ledger), `observability_product_daily` (the funnel rollup), `observability_ai_queue_open` (the still-open AI jobs), `observability_product_actor_daily` (the retention cohorts) and `observability_evaluation_scores` (evaluator + annotation rows).
- **Migration Scripts:** `v9_0__init_observability` and `v9_1__observability_rollup_runs`; Batch 3 added `v9_2__ai_job_spend_and_attribution`, `v9_3__runtime_capture_and_product`, `v9_4__provider_health_last_error`, `v9_5__ai_queue_open`, `v9_6__product_actor_daily` and `v9_7__evaluation_scores`. All are additive on the same single-head chain.
- **`ops`-table reconciliation** (see §2.14 §3): `ops.cost_meters` is **subsumed** by `observability_ai_cost_budget` - the per-provider monthly spend vs `NFR-001` budget, including the alert threshold, is now owned and written by `MOD-013` (and by the nightly rollup), so the `ops` schema is not created. `ops.restore_validations` and `ops.e2e_runs` **stay** with `PHASE-14B`; when that gate runs they land in the durability/verification schemas of that phase, not in `observability`.

#### 4. Infrastructure, DevOps & Environment Targets

- Every vendor client is env-gated and no-ops when unconfigured, mirroring the existing Langfuse/Redis no-op pattern, so a deployment that sets nothing behaves exactly as it did before this phase. The gate list, its defaults and which vars are dashboard-only secrets are owned by the deployment plan (§4.1 settings, §5.2 Cloud Run env table) - this roadmap states the constraint, not the inventory.
- Postgres `observability` is the system of record, so vendor retention limits (Grafana ~14 d, Sentry ~5k events/mo, Langfuse ~50k observations/mo) or vendor churn never lose the decision data; sampling keeps free-tier volume bounded and quota is alerted.
- Nightly rollup runs as a scheduled GitHub Actions workflow (`observability-rollup.yml`) rather than in-process, because the Cloud Run service scales to zero when idle.
- Exporters force-flush on shutdown so Cloud Run spin-down does not drop buffered telemetry; an external free uptime monitor probes `GET /health` because it survives cold starts.
- No PHI anywhere in telemetry: redaction at the structlog processor, `before_send` in Sentry, and an attribute allow-list on OTel spans (`NFR-SEC-006`).
- Batch 3 added two repo-owned infra artefacts rather than more vendor configuration: the Grafana dashboards, datasource and alert rules live as files under `deploy/grafana/` (#748), and the OpenTelemetry collector configuration is the cardinality firewall that bounds what may ever be exported (`ADR-0029`, #749).

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By                                    | Potential Risk                                                     | Mitigation Plan                                                                                       |
| :--------------------------------------------------------- | :----------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------- |
| `PHASE-8` + doctor-console batches (current)               | Aggregates built over features that do not exist yet (Phases 9-13) | `observability_business_daily` is a registry-driven rollup, so later metrics are additive             |
| Free-tier ceilings (Grafana 14 d, Sentry 5k, Langfuse 50k) | Vendor quota exhaustion loses the decision data                    | Postgres system of record; configurable sampler; quota alerting                                       |
| PHI leakage into third-party telemetry                     | `NFR-SEC-006` breach via a third party                             | Processor redaction, `before_send` scrub, span attribute allow-list, tests                            |
| Module-isolation rule (`ADR-0003`)                         | Aggregation tempts cross-schema SQL                                | Aggregation only via outbox events; narrow read-only exception where a payload lacks a field; CI gate |
| Cloud Run spin-down drops buffered telemetry               | Telemetry lost exactly when it matters                             | Force-flush exporters on shutdown + external uptime monitor                                           |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** the free-tier quota posture and the Batch-2 Security & Guardrails scope (CSP report-only flip against the deployed frontend, `ADR-0007`).
- **Target for `prototype`:** the operator Observability tab (overview, cost, usage, quality, health) and the alert feed - built in `prototype/` before the C-tickets.
- **Target for `to-spec` & `to-tickets`:** delivered as Batch 1 (plan §12, #693-#716) and Batch 3 (plan §12.1, #718-#757). No new feature work; every surface is operator-facing.

#### 7. Carried-forward hardening map (plan Appendix A)

The production-readiness audit's twelve hardening items (preserved in `docs/plans/plan-phase14-observability.md` Appendix A) map to a ticket or a later phase as follows - none is left without a home:

| #   | Item                                                   | Grade  | Home                                                                                                                                                                                   |
| :-- | :----------------------------------------------------- | :----- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Structured JSON logging (structlog)                    | C      | `PHASE-14A` #694 (A1)                                                                                                                                                                  |
| 2   | Error tracking (Sentry or equiv)                       | High   | `PHASE-14A` #696 (A4)                                                                                                                                                                  |
| 3   | Basic metrics + `/metrics` (OTel primary)              | C      | `PHASE-14A` #697 (A3) - OTel metrics over OTLP; `/metrics` behind `METRICS_ENABLED`                                                                                                    |
| 4   | Cache hit/miss counters on Redis caches                | C      | `PHASE-14A` #698 (A3b)                                                                                                                                                                 |
| 5   | CSP header (report-only first)                         | High   | `PHASE-14A` Batch 2 - Security & Guardrails (plan §10/§13, `CSP_REPORT_ONLY`)                                                                                                          |
| 6   | XSS / HTML sanitizer (`nh3`/`bleach`)                  | High   | `PHASE-14A` Batch 2 - Security & Guardrails                                                                                                                                            |
| 7   | SQLAlchemy pool sizing config                          | C+     | `PHASE-14B` (config-only, single Cloud Run instance defaults)                                                                                                                          |
| 8   | Dockerfile for backend                                 | C+     | `PHASE-14B` (additive; enables local parity + the horizontal-scaling path)                                                                                                             |
| 9   | Redis-backed distributed rate limiter                  | C      | Later - launch prep / multi-instance (`PHASE-14B` or beyond)                                                                                                                           |
| 10  | Rate limiting beyond `/v1/auth/*`                      | C      | Later - depends on #9                                                                                                                                                                  |
| 11  | Redis-backed idempotency store                         | C+     | Later - multi-instance only                                                                                                                                                            |
| 12  | Business metrics dashboard (funnel, OTP, consent rate) | Medium | `PHASE-14A` Batch 3 delivered the Business and Product lenses (#731-#743) over `observability_business_daily` and `observability_product_*`; the Phases 9-13 population stays deferred |

---

### 2.14 Phase 14B: End-to-End Integration & Release Readiness

- **Phase ID:** `PHASE-14B-RELEASE`
- **Retitled:** the roadmap's original `PHASE-14` "End-to-End Integration, Observability & Release Readiness" was split - its observability slice is now `PHASE-14A` (§2.14a). What remains here is the release gate, which cannot run until Phases 9-13 exist. `cost_meters` telemetry moved with the observability slice; `restore_validations` / `e2e_runs` stay here.
- **Batch 2 (this delivery):** Operator tiers, `MOD-014` ops configuration module, CSP report-only + collector, security signal aggregation (auth/lockout, consent/rate-limit, prompt injection), webhook-signature monitoring deferral, alert routing (Slack/SMTP), evaluation dataset API + judges, evals page, settings page (AI, notifications, feature flags, users), admin navigation filtering. Design records: ADR-0033 (operator tiers), ADR-0034 (ops module), ADR-0035 (CSP report-only), ADR-0032 (webhook deferral).
- **Phase Strategic Objective:** Prove the complete care loop end-to-end (intake → consult → diagnostics → prescription → delivery → settlement → chronic care), verify compliance/durability/cost floors, and harden the Daltonganj production environment for launch.
- **Release Readiness Criteria:** Full-loop E2E test suite passes (loop stages 1–10 from PRD §5.1; stage-timestamp deltas recorded for `KPI-008`); cross-module audit wiring verified (every regulated act present in the append-only trail); backup ≥ daily + monthly restore-validation drill passes (`NFR-004`, `GAP-012`); cost telemetry shows monthly spend within `NFR-001`/`KPI-007` (read from the `PHASE-14A` aggregates); load check meets `NFR-003` page budget; launch runbook + staging→prod promotion complete.

#### 1. In-Scope Modules & Features

| PRD Feature ID            | Feature Name                                                                    | Internal Module ID (Mod 6)                                  | External Interface ID (Mod 5)                |
| :------------------------ | :------------------------------------------------------------------------------ | :---------------------------------------------------------- | :------------------------------------------- |
| All `FEAT-001`–`FEAT-020` | Full care loop (integration verification)                                       | All `MOD-001`–`MOD-011`                                     | All `ACT-001`–`ACT-005`, `EXT-001`–`EXT-004` |
| Batch 2 scope             | Operator tiers, ops config, security monitoring, evals, alert routing, settings | `MOD-014` (Ops), `MOD-013` (Observability), `MOD-001` (IAM) | `ACT-005` (Operator)                         |

#### 2. Deferred / Out-of-Scope Items

- Geographic expansion beyond Daltonganj (open `ISSUE-004`).
- `REQ-026` baseline parsing, `REQ-038` ABHA, `REQ-039` monetization, `REQ-040` native/WhatsApp-first (all carried forward).
- The observability platform itself - delivered ahead of this gate as `PHASE-14A` (§2.14a); this phase consumes its cost/health signals rather than rebuilding them.
- LLM-as-judge evaluators (completeness, confidence calibration, rx-draft accuracy), judge-vs-human agreement, richer dataset workflow - deferred to post-launch.

#### 3. Data Schema & Entity Delta (Phase Data Model)

- **Databases Introduced/Updated:** PostgreSQL `ops` schema (the thirteenth `MODULE_SCHEMAS` entry) + durability/verification tables for the release gate.
- **Tables / Entities Created/Modified:** `ops_settings`, `ops_setting_history`, `ops_feature_flags`, `ops_feature_flag_history`, `ops_outbox`, `ops_consumed_events` (MOD-014); `restore_validations` (monthly drill log) and `e2e_runs` (loop-stage timestamps for `KPI-008`) - both stay in PHASE-14B's own schema. `cost_meters` is **subsumed** by `PHASE-14A`'s `observability_ai_cost_budget` (monthly spend per provider vs the `NFR-001` budget), which now owns the per-provider cap, the alert threshold and the current spend; the gate reads that aggregate instead of writing its own meter.
- **Migration Scripts:** `v9_9__init_ops` (MOD-014); additive migrations in PHASE-14B's own schema for durability/verification; no `observability` migration.

#### 4. Infrastructure, DevOps & Environment Targets

- **Hosting / Cloud Provisioning:** Production single VM (FastAPI + worker + Next.js + Postgres + MinIO), TLS 1.2+, backup cron (RPO ≤ 24 h) + monthly restore drill. The observability stack itself (logs, metrics, traces, alerts, cost-alert wiring) was delivered ahead of this gate as `PHASE-14A` (§2.14a) and is carried over to the VM topology by swapping the vendor endpoints, not rebuilt.
- **CI/CD Requirements:** E2E suite runs on every merge + nightly on staging; release gate = E2E green + restore drill green + cost-under-budget check (the cost check reads the `PHASE-14A` `observability_ai_cost_budget` aggregate).

#### 5. Phase Dependency & Risk Matrix

| Dependency / Blocked By         | Potential Risk                                     | Mitigation Plan                                                  |
| :------------------------------ | :------------------------------------------------- | :--------------------------------------------------------------- |
| All phases 1–13                 | Integration gaps between module seams              | Full-loop E2E + stage-timestamp deltas; audit completeness check |
| Open `AMB-002` (acceptance bar) | "Full care loop proven" bar undefined              | Use PRD §1.3 proposed targets; revisit post-launch               |
| `NFR-004` durability            | Data loss on longitudinal record (`RISK-EVAL-005`) | Daily backups + validated monthly restore drill before launch    |

#### 6. Downstream AI Engineering Handoff Specs

- **Target for grilling (`grill-with-docs`):** `AMB-002` acceptance bar; launch checklist completeness; residual open decisions (`GAP-005/011/013`, `CFL-001/002/003/004`, `AMB-003/004/006`) that must NOT block launch.
- **Target for `prototype`:** launch-readiness views only (audit completeness report, release-gate checklist, activation queue). Cost telemetry, latency and health dashboards were prototyped and delivered under `PHASE-14A` (§2.14a).
- **Target for `to-spec` & `to-tickets`:** Scope boundary = E2E test suite, backup/restore drill automation, launch runbook + release gate. No new feature work, and no observability build (that is `PHASE-14A`).

---

## 3. End-to-End Traceability Matrix (Phased Delivery)

> **Chassis inserts:** `PHASE-2.5` (#146), `PHASE-2.6` (spec #191), and `PHASE-8.1` (issue #438) are frontend chassis inserts. `PHASE-2.5`/`PHASE-2.6` sit between Phases 2 and 3, delivering cross-cutting `REQ-003`/`REQ-006` frontend surfaces ahead of their feature phases, creating no PRD features and no schema deltas (one additive `MeResponse.phone` field), so they carry no rows below - their scope is governed by `docs/design/ui-blueprint.md` and their specs in §2.2a/§2.2b. `PHASE-8.1` sits between Phases 8 and 9, delivering the doctor console UI and pick-a-doctor step with six additive backend deltas (no schema changes under #438; the #479 completion added `iam_patient_profiles` and the consent-at-pick grant (two scopes at #480, widened to `health_background` #663) - see §2.8a §7), so its §3 rows reflect the new backend surfaces consumed by the frontend. Statuses reflect delivery through the PHASE-8.1-completion (#479, 2026-09-20): single-phase rows whose phase is shipped read `Delivered`; multi-phase rows read `Delivered` once their final phase is shipped (until then, `In progress`). The doctor-console/profiles batch (#529) is a maintenance-grade pass over delivered surfaces - it creates no new PRD feature, so no `FEAT-xxx` row above changes identity; what it added to those features is carried by the `batch #529` rows appended below, and see §2.8a §8 for its module/feature surface. Batch 3 (#717) follows the same convention: it creates no new PRD feature either, so what it added to `FEAT-007`, `FEAT-015` and `NFR-001`/`NFR-003` is carried by the `batch #717` rows appended below.

### 3.1 Feature → Module → Phase Traceability

| PRD Feature ID                                                                              | Module ID                                             | Phase Assigned                                                | Data Schema Impact                                                                                                                                                                                                                                                             | Infra Impact                                                                                                                                   | Status                                 |
| :------------------------------------------------------------------------------------------ | :---------------------------------------------------- | :------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------- |
| `FEAT-001` (registration & identity)                                                        | `MOD-001`                                             | Phase 2                                                       | `iam` - identities, otp_challenges, sessions, role_grants                                                                                                                                                                                                                      | SMS/OTP adapter + edge JWT/RBAC                                                                                                                | Delivered                              |
| `FEAT-002` (record & consent)                                                               | `MOD-003`, `MOD-004`                                  | Phase 3                                                       | `health` - patient_records, record_entries; `consent` - consents, consent_events, egress_log                                                                                                                                                                                   | Redis consent cache                                                                                                                            | Scheduled                              |
| `FEAT-003` (own record & access view)                                                       | `MOD-003`, `MOD-011`                                  | Phase 4                                                       | `health` - record_access_history; `audit` - audit_events                                                                                                                                                                                                                       | None new                                                                                                                                       | Scheduled                              |
| `FEAT-004` (directory & search)                                                             | `MOD-002`                                             | Phase 6                                                       | `partner` - directory_index, service_areas                                                                                                                                                                                                                                     | Redis search cache; geo index                                                                                                                  | Scheduled                              |
| `FEAT-005` (profiles & credentials)                                                         | `MOD-002`                                             | Phase 6                                                       | `partner` - partner_credentials (expiry/revoked)                                                                                                                                                                                                                               | Credential-expiry deactivation                                                                                                                 | Scheduled                              |
| `FEAT-006` (symptom intake)                                                                 | `MOD-005`                                             | Phase 7                                                       | `intake` - intakes, media_refs                                                                                                                                                                                                                                                 | Object storage `intake/`                                                                                                                       | Scheduled                              |
| `FEAT-007` (AI pre-summary)                                                                 | `MOD-005`                                             | Phase 7                                                       | `intake` - pre_summaries, ai_jobs                                                                                                                                                                                                                                              | LLM adapter + budget meter                                                                                                                     | Scheduled                              |
| `FEAT-008` (consult handshake)                                                              | `MOD-006`                                             | Phase 8 + 8.1                                                 | `care` - cases                                                                                                                                                                                                                                                                 | Doctor channel; pick-a-doctor step                                                                                                             | Delivered                              |
| `FEAT-009` (e-prescription)                                                                 | `MOD-006`, `MOD-005`                                  | Phase 8 + 8.1                                                 | `care` - prescriptions, rx_items, rx_approvals, doctor_inputs                                                                                                                                                                                                                  | Object storage `rx_input/`; approval gate                                                                                                      | Delivered                              |
| `FEAT-010` (diagnostics booking)                                                            | `MOD-007`                                             | Phase 9                                                       | `diagnostics` - diagnostic_orders, sample_pickups                                                                                                                                                                                                                              | Lab channel                                                                                                                                    | Scheduled                              |
| `FEAT-011` (report match & filing)                                                          | `MOD-007`                                             | Phase 9                                                       | `diagnostics` - lab_reports, report_uploads, upload_matches                                                                                                                                                                                                                    | Upload scanning; `reports/` bucket                                                                                                             | Scheduled                              |
| `FEAT-012` (fulfilment routing)                                                             | `MOD-008`                                             | Phase 10                                                      | `fulfillment` - fulfillment_orders, fulfillment_events                                                                                                                                                                                                                         | Chemist channel                                                                                                                                | Scheduled                              |
| `FEAT-013` (out-of-stock / delivery failure)                                                | `MOD-008`                                             | Phase 10                                                      | `fulfillment` - out_of_stock_items, patient_choices                                                                                                                                                                                                                            | Latency measurement (KPI-008)                                                                                                                  | Scheduled                              |
| `FEAT-014` (open registration & gated activation)                                           | `MOD-002`, `MOD-001`                                  | Phase 5                                                       | `partner` - partner_profiles, partner_credentials, partner_verifications; `iam` - role_grants                                                                                                                                                                                  | Operator Console route group                                                                                                                   | Scheduled                              |
| `FEAT-015` (operator console)                                                               | `MOD-002`, `MOD-011`                                  | Phase 5                                                       | `partner` - partner_verifications; `iam` - MFA                                                                                                                                                                                                                                 | Operator MFA                                                                                                                                   | Scheduled                              |
| `FEAT-016` (settlement & payments)                                                          | `MOD-009`, `MOD-011`                                  | Phase 11                                                      | `settlement` - settlements, payment_intents, webhook_events                                                                                                                                                                                                                    | UPI adapter + HMAC webhooks                                                                                                                    | Scheduled                              |
| `FEAT-017` (cancellations & refunds)                                                        | `MOD-009`                                             | Phase 11                                                      | `settlement` - cancellations, refund_records, cancellation_policies                                                                                                                                                                                                            | Policy display cache                                                                                                                           | Scheduled                              |
| `FEAT-018` (chronic metrics & follow-ups)                                                   | `MOD-003`, `MOD-010`                                  | Phase 12                                                      | `health` - chronic_metrics, follow_up_plans                                                                                                                                                                                                                                    | Scheduler due-eval job                                                                                                                         | Scheduled                              |
| `FEAT-019` (WhatsApp notifications)                                                         | `MOD-010`                                             | Phase 13                                                      | `notify` - notifications, notification_schedules, delivery_logs                                                                                                                                                                                                                | WhatsApp adapter + signed callbacks                                                                                                            | Scheduled                              |
| `FEAT-020` (audit trail & consent lifecycle)                                                | `MOD-011`, `MOD-004`                                  | Phase 4                                                       | `audit` - audit_events, tamper_attempts                                                                                                                                                                                                                                        | Append-only DB policy                                                                                                                          | Scheduled                              |
| `batch #529` (health background, extends `FEAT-002`)                                        | `MOD-003`, `MOD-004`                                  | batch #529                                                    | `health` - health_background_snapshots, health_background_metrics; `consent` - record-scope enum + CHECKs extended with `health_background`                                                                                                                                    | First-save auto-grant; consent cache                                                                                                           | Delivered                              |
| `batch #529` (profile photos, extends `FEAT-005`)                                           | `MOD-001`, `MOD-002`                                  | batch #529                                                    | `iam` - iam_patient_profiles.photo_ref; `partner` - partner_profiles photo/practice fields                                                                                                                                                                                     | Private `profile-media` object storage                                                                                                         | Delivered                              |
| `batch #529` (Patients list, extends `FEAT-008`)                                            | `MOD-012`, `MOD-004`, `MOD-006`, `MOD-001`, `MOD-003` | batch #529                                                    | none - derived over existing schemas (no patient-relationship table)                                                                                                                                                                                                           | Doctor channel Patients/Profile routes                                                                                                         | Delivered                              |
| `batch #529` (access + egress logging, extends `FEAT-003`/`FEAT-020`)                       | `MOD-003`, `MOD-004`, `MOD-012`                       | batch #529                                                    | `health` - record_access_history surface markers; `consent` - egress_log rows for detail/photo reads                                                                                                                                                                           | No new events - rides `record.accessed` / `consent.granted`                                                                                    | Delivered                              |
| `batch #599` (profile redesign, extends `FEAT-004`/`FEAT-005`)                              | `MOD-002`, `MOD-012`                                  | batch #599                                                    | `partner` - partner_pin_centroids, partner_directory_index (geo derived on section saves, ADR-0021/0022)                                                                                                                                                                       | Four section write routes (practice/address/about/notifications); whole-form write retired (#611)                                              | Delivered (#600-#622)                  |
| `batch #717` (event identity & attribution foundation, extends `FEAT-007`/`NFR-001`)        | `MOD-005` (publishes), `MOD-013` (subscribes)         | batch #717                                                    | `observability` - observability_ai_job_spend, observability_care_attribution_edges, observability_attribution_daily                                                                                                                                                            | Widened `ai_job.*` identity; `intake.doctor_assigned` and `intake.composer_opened`; the per-job spend source and the event-carried doctor edge | Delivered (#718-#725)                  |
| `batch #717` (reliability lens & live errors, extends `NFR-003`)                            | `MOD-013`                                             | batch #717                                                    | `observability` - observability_error_events, observability_http_minute, observability_ai_queue_open                                                                                                                                                                           | Gateway error capture; per-minute HTTP counter; queue depth/age alert; the alert kinds and the operator acknowledgement write                  | Delivered (#726-#730, #734-#736, #738) |
| `batch #717` (business lens, extends `FEAT-007`/`NFR-001`)                                  | `MOD-013`                                             | batch #717                                                    | `observability` - observability_ai_job_spend, observability_attribution_daily                                                                                                                                                                                                  | Period spend against the cap, unit metrics and the attribution breakdown; the Business lens page                                               | Delivered (#731-#733, #737)            |
| `batch #717` (product lens, extends `FEAT-015`)                                             | `MOD-013`                                             | batch #717                                                    | `observability` - observability_product_events, observability_product_daily, observability_product_actor_daily                                                                                                                                                                 | Product ledger and funnel registry; funnel / active-user / retention reads; product page                                                       | Delivered (#739-#743)                  |
| `batch #717` (operator console IA, extends `FEAT-015`)                                      | - (frontend navigation configuration, no module)      | batch #717                                                    | none - derived over the existing operator surfaces                                                                                                                                                                                                                             | One nav config drives the sidebar groups, the mobile More sheet and the sub-navigation                                                         | Delivered (#744-#747)                  |
| `batch #717` (vendor assets & evaluations, extends `FEAT-007`)                              | `MOD-013`                                             | batch #717                                                    | `observability` - observability_evaluation_scores                                                                                                                                                                                                                              | Repo-owned Grafana assets and the collector cardinality firewall; the Langfuse daily pull, code evaluators and the annotation queue            | Delivered (#748-#753)                  |
| `PHASE-14B` Batch 2 (operator tiers, ops config, security monitoring, evals, alert routing) | `ACT-005` (operator)                                  | `MOD-014` (Ops) + `MOD-013` (Observability) + `MOD-001` (IAM) | `ops` - ops_settings, ops_setting_history, ops_feature_flags, ops_feature_flag_history; `observability` - alert kinds + security signals extended (CSP, auth/lockout, consent/rate-limit, webhook deferral, prompt injection); `iam` - operator profile tier/active/MFA fields | In progress                                                                                                                                    |
| `NFR-001` (cost floor)                                                                      | all modules                                           | Phase 1, 7, 14A                                               | `intake` - intake_ai_jobs; `observability` - observability_ai_cost_budget (subsumes the planned `ops` - cost_meters, §2.14 §3)                                                                                                                                                 | Budget meters + cost alerts; operator Observability tab                                                                                        | In progress                            |
| `NFR-002` (security & privacy)                                                              | `MOD-001`, `MOD-003`, `MOD-004`, `MOD-011`            | Phase 2, 3, 4                                                 | `iam`, `health`, `consent`, `audit`                                                                                                                                                                                                                                            | TLS 1.2+; RBAC at edge                                                                                                                         | In progress                            |
| `NFR-003` (performance)                                                                     | Gateway + all modules                                 | Phase 1, 14A, 14B                                             | -                                                                                                                                                                                                                                                                              | Page-budget + latency budgets; OTel latency histograms + SLO alerts (PHASE-14A)                                                                | In progress                            |
| `NFR-004` (availability & durability)                                                       | `MOD-003` + shared infra                              | Phase 1, 14B                                                  | all schemas (RPO ≤ 24 h)                                                                                                                                                                                                                                                       | Daily backup + monthly restore drill (`PHASE-14B`)                                                                                             | In progress                            |
| `NFR-D01` (auditability)                                                                    | `MOD-011`                                             | Phase 4                                                       | `audit`                                                                                                                                                                                                                                                                        | Append-only engine                                                                                                                             | Scheduled                              |
| `NFR-D02` (data governance)                                                                 | `MOD-004`, `MOD-011`                                  | Phase 3, 4                                                    | `consent`, `audit`                                                                                                                                                                                                                                                             | Consent versioning + egress log                                                                                                                | Scheduled                              |

### 3.2 External Interface / Actor → Phase Traceability

| External Interface / Actor ID | Phase Assigned                                                                                                                                                   | Primary Module                  | Verification Hook                                                                                                  |
| :---------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------ | :----------------------------------------------------------------------------------------------------------------- |
| `ACT-001` (Patient)           | Phase 2 (PWA shell) + 2.5/2.6 (shell/public-face chassis) + 8.1 (pick-a-doctor) → increments through 3, 4, 6, 7, 9, 10, 11, 12, 13                               | `MOD-001` + channel             | Feature E2Es per owning phase                                                                                      |
| `ACT-002` (Doctor)            | Phase 8 (backend) + Phase 8.1 (console UI) + batch #529 (Patients list, profile, console chrome)                                                                 | `MOD-006` + `MOD-012`           | Rx approval-gate E2E; Patients-list section gates + photo refusal                                                  |
| `ACT-003` (Lab)               | Phase 9                                                                                                                                                          | `MOD-007`                       | Match-before-file E2E                                                                                              |
| `ACT-004` (Chemist)           | Phase 10                                                                                                                                                         | `MOD-008`                       | Fulfilment state E2E                                                                                               |
| `ACT-005` (Operator)          | Phase 5 (console) + Phase 4 (audit views) + Phase 14A Batch 1 (Observability tab) + Batch 3 (Business/Reliability/Product lenses, console IA)                    | `MOD-002`, `MOD-011`, `MOD-013` | Verification queue + audit query E2Es; operator observability route RBAC; sidebar E2E across the Batch 3 IA (#756) |
| `EXT-001` (SMS/OTP)           | Phase 2                                                                                                                                                          | `MOD-001`                       | Mocked-SMS auth E2E                                                                                                |
| `EXT-002` (LLM/AI)            | Phase 0 (spike) + Phase 7                                                                                                                                        | `MOD-005`                       | Mocked-LLM pipeline + budget tests                                                                                 |
| `EXT-003` (WhatsApp)          | Phase 13                                                                                                                                                         | `MOD-010`                       | Signed-callback + notifications-only tests                                                                         |
| `EXT-004` (UPI GW)            | Phase 11                                                                                                                                                         | `MOD-009`                       | Webhook replay/idempotency tests                                                                                   |
| `EXT-005` (Langfuse Cloud)    | Phase 7 (SDK + `@observe` gate) + Phase 14A (singleton wiring, priced spans) + batch #717 (daily batch pull of the priced spans into the `observability` schema) | `MOD-005`, `MOD-013`            | PHI-free span-metadata allow-list test; budget meter priced from the real table                                    |
| `EXT-006` (Grafana Cloud)     | Phase 14A + batch #717 (repo-owned dashboards/datasource/alert rules, collector cardinality firewall)                                                            | `MOD-013`                       | OTLP export E2E + operator deep-link resolution                                                                    |
| `EXT-007` (Sentry)            | Phase 14A (SDK, `before_send` scrub, release tagging); the error stream `MOD-013` reads is the platform's own in-process error buffer, not a Sentry feed         | `MOD-013`                       | `before_send` PHI scrub test + release tagging                                                                     |

### 3.3 Module Primary-Build-Phase Map (every `MOD-xxx` covered)

| Module                            | Primary Build Phase | First Consumed By                     | Traceability Note                                                                                                                                                                                                                                                                                           |
| :-------------------------------- | :------------------ | :------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MOD-001` (IAM)                   | Phase 2             | all phases (edge scope)               | Facade extended Phase 5 (partner/operator roles), Phase 8.1 (patient profile persistence), batch #529 (profile photo surface)                                                                                                                                                                               |
| `MOD-002` (Partner & Directory)   | Phase 5             | Phase 6 (search)                      | Facade extended Phase 8.1 (consultation fee on profile), batch #529 (private doctor profile + photo); batch #717's operator console IA is frontend navigation configuration and touches no module                                                                                                           |
| `MOD-003` (LHR)                   | Phase 3             | Phase 4, 12 (access view, metrics)    | Facade extended batch #529 (health background snapshot + series; doctor-consent-gated reads; access logging)                                                                                                                                                                                                |
| `MOD-004` (Consent)               | Phase 3             | all sharing phases (7, 8, 9)          | Facade extended Phase 8.1 (consent-at-pick grant, widened to three scopes #663), batch #529 (`health_background` scope, ADR-0018)                                                                                                                                                                           |
| `MOD-005` (Intake & AI)           | Phase 7             | Phase 8 (rx draft)                    | Facade extended batch #717 (widened `ai_job.*` identity, the `intake.doctor_assigned` and `intake.composer_opened` events, draft-leg metering - ADR-0027)                                                                                                                                                   |
| `MOD-006` (Care & Rx)             | Phase 8             | Phase 10 (routing), 13 (schedules)    | Facade extended Phase 8.1 (pick write, queue/read seams)                                                                                                                                                                                                                                                    |
| `MOD-007` (Diagnostics)           | Phase 9             | Phase 11 (order context)              | -                                                                                                                                                                                                                                                                                                           |
| `MOD-008` (Fulfillment)           | Phase 10            | Phase 13 (status notifications)       | -                                                                                                                                                                                                                                                                                                           |
| `MOD-009` (Settlement)            | Phase 11            | Phase 14B (audit completeness)        | -                                                                                                                                                                                                                                                                                                           |
| `MOD-010` (Notifications)         | Phase 13            | -                                     | Consumes Phase 8/12 events                                                                                                                                                                                                                                                                                  |
| `MOD-011` (Audit)                 | Phase 4             | all phases (audit.event)              | Engine precedes consumers                                                                                                                                                                                                                                                                                   |
| `MOD-012` (Doctor Console)        | batch #529 (seam)   | doctor channel (Patients, detail)     | Facade-only composition seam; no schema, no events (ADR-0019)                                                                                                                                                                                                                                               |
| `MOD-013` (Observability)         | Phase 14A           | operator channel (Observability tab)  | Private `observability` schema, no domain rows; aggregates arrive by outbox event only (ADR-0025); telemetry, not a domain bounded context. Batch 3 extended it with the attribution, reliability, product and evaluation tables and the Business/Reliability/Product lenses (ADR-0027, ADR-0028, ADR-0030) |
| `MOD-014` (Ops)                   | PHASE-14B Batch 2   | operator channel (Settings tab)       | Private `ops` schema (thirteenth `MODULE_SCHEMAS` entry); effective settings, feature flags, notification routing; publishes `audit.event`; no domain facade for other modules. Design record ADR-0034.                                                                                                     |
| `profile-media` (storage adapter) | batch #529 (port)   | `MOD-001`, `MOD-002` (photo surfaces) | Port-only seam; no schema, no events; private encrypted `profile-media` bucket (ADR-0020)                                                                                                                                                                                                                   |

---

## 4. Verification Checklist

- [x] **Every `FEAT-001`–`FEAT-020` assigned to exactly one phase** (§3.1), with chassis-insert extensions where a feature's frontend ships separately after its backend (`PHASE-8.1` extends `FEAT-008`/`FEAT-009`).
- [x] **Every `MOD-001`–`MOD-011` (and the later `MOD-013`) has a primary build phase** and every consumer is ordered after its producer (§2 spine, §3.3).
- [x] **Every `EXT-001`–`EXT-007` and `ACT-001`–`ACT-005` placed** with its owning phase (§3.2). `EXT-005`–`EXT-007` (the observability vendors) join in `PHASE-14A`.
- [x] **Every phase is small and independently verifiable** - each has explicit release-readiness criteria, schema delta, infra targets, and no dependency on an unbuilt phase's outputs. `PHASE-14A` was front-carved for this reason: it depends only on Phase 8 and the doctor-console batches, while the remaining gate (`PHASE-14B`) still waits on Phases 9-13.
- [x] **Every phase details its data-schema & entity delta** with versioned migrations (`v0.0` → `v9_1__observability_rollup_runs`; `PHASE-14B` adds its own durability/verification tables).
- [x] **Phases ordered by dependency** - foundation/auth → data engine → onboarding/directory → core workflows → integrations → events → admin/observability.
- [x] **Cost floor preserved throughout** (`NFR-001`): single VM + one PostgreSQL, no paid frameworks, LLM budget-metered, spike before any AI spend.
- [x] **Deferred items explicit** (`REQ-026`, `REQ-038/039/040`, open `CFL`/`GAP`/`AMB` decisions) and not silently dropped.

_Next stage: each phase feeds `grill-with-docs` (handoff block 6), `prototype`, then `to-spec` / `to-tickets` to publish engineering backlog tickets._
