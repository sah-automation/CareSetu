# Internal Module Architecture Document (Whitebox View)

**System Name:** CareSetu Platform
**Document Version:** 1.0 (Baseline)
**Date:** 2026-08-07
**Lead Architect:** Engineering / Architecture (derived from System Context v1.0 & PRD v1.0)
**Upstream Inputs:** System Context & External Architecture v1.0 (`ACT-001`–`ACT-005`, `EXT-001`–`EXT-004`) | PRD v1.0 (`FEAT-001`–`FEAT-020`, `NFR-001`–`NFR-004`, `NFR-D01`, `NFR-D02`)

---

## 1. Architectural Strategy & Decomposition Style

**Strategy: Modular Monolith with Event-Driven Seams** (single FastAPI deployable, one PostgreSQL instance, one async worker process). The dominant constraint is `NFR-001` (total monthly operating + hosting + AI spend ≤ ₹2,000) - microservices or managed brokers would multiply hosting cost and violate the cost floor. Instead, the monolith preserves **strict module isolation** so it can be re-cut into services later without redesign, while running today on a single VM + single Postgres + optional Redis.

**Core design principles:**

- **Bounded-Context Modularity (DDD).** Eleven modules (`MOD-001`–`MOD-011`), each mapped to one bounded context and one aggregate root family, plus two registered schema-less seams from the doctor-console/profiles batch: the facade-only doctor console seam `MOD-012` (Doctor Console, `modules/doctor`, §3.12) that owns no schema and composes only existing module facades, and the `profile-media` storage adapter (`modules/profile_media`, §3.13), a shared technical port rather than a bounded context. Each module owns its business logic and its state transitions; no shared services layer that bleeds state between contexts.
- **Database-per-Module Isolation.** One physical PostgreSQL instance, **eleven private schemas** (`MOD-012` and the `profile-media` adapter own none - the console seam resolves every read over the consent, care, identity, and health facades, and the adapter holds only object keys). No module ever queries another module's tables; all cross-module data access flows through the module's **public facade (sync API)** or the **event bus (async)**. The isolation rule is the module's schema + a CI-enforced dependency rule (no cross-schema imports / no foreign keys across schemas).
- **Transactional Outbox for Async.** Every module publishes events by writing to its own outbox table **in the same DB transaction** as the state change. The async dispatcher polls outboxes and fans out to subscribers. Delivery is **at-least-once**; every subscriber is idempotent (dedupe on `event_id`).
- **Clean / Hexagonal Boundaries.** Each module has a domain core (pure logic + state machines) and adapters (FastAPI routers, event handlers, external provider clients). Ports/interfaces are the only import paths a module may use to reach another module.
- **Cost-first Infrastructure.** No paid frameworks (`NFR-001`). PostgreSQL on the same VM; object storage (S3-compatible) for PHI media; Redis optional and replaceable by SQL-backed caches.
- **PHI minimisation & consent gating.** No module ever egresses PHI without a consent check against `MOD-004` and an audit append to `MOD-011` (`NFR-SEC-006`, `FEAT-002`, `FEAT-020`).

**Frontend strategy.** Three Next.js (React) channels - Patient Web App (PWA), Partner Web App, Operator Console - share one codebase / one deployment with role-scoped route groups to honour the ₹2,000 cost floor. They are containers (channels), not domain modules; all business state lives behind the backend modules.

**Explicitly carried forward / not claimed by any module (per blackbox §3.2 & PRD §3.2):**

- `REQ-026` lab-report baseline parsing - deferred; `FEAT-011` is filing-only.
- `REQ-038` ABHA integration, `REQ-039` monetization, `REQ-040` native/WhatsApp-first channels - out of scope (`[FUTURE]`).
- Open decisions `CFL-002/003/004`, `GAP-001/004/007/010/011/013`, `AMB-002/003/004/006` keep their PRD baseline assumptions; module behaviour is defined on those baselines and re-cut only when decided (see §5 note).

---

## 2. C4 Model - Level 2 & 3: Internal Container & Component Diagram

### 2.1 Level 2 - Container diagram

```mermaid
C4Container
  title CareSetu Container diagram (Level 2)

  Person(patient, "Patient", "ACT-001")
  Person(doctor, "Doctor Partner", "ACT-002")
  Person(lab, "Lab Partner", "ACT-003")
  Person(chemist, "Chemist Partner", "ACT-004")
  Person(operator, "Operator", "ACT-005")

  Container(spa_patient, "Patient Web App", "Next.js / React (PWA)", "ACT-001 channel: register, OTP, consent, symptom intake, bookings, metric logging, record & access-history view")
  Container(spa_partner, "Partner Web App", "Next.js / React", "ACT-002/003/004 channel: consult handshake, rx review/approve, bookings, report upload, fulfilment status")
  Container(spa_operator, "Operator Console", "Next.js / React", "ACT-005 channel: credential verification, activation gating, dispute moderation, audit views")
  Container(gateway, "API Gateway / Edge", "FastAPI ingress middleware", "TLS termination, rate limiting, JWT verification, RBAC scope enforcement point")
  Container(backend, "CareSetu Backend", "FastAPI modular monolith (MOD-001..MOD-012)", "Domain logic per bounded context; each module owns its schema and publishes via outbox (MOD-012 is a facade-only console seam)")
  Container(worker, "Async Dispatcher / Scheduler", "Python asyncio worker", "Polls outbox tables, fans out events, runs notification cron (APScheduler)")
  ContainerDb(db, "PostgreSQL", "11 private schemas + per-module outbox tables", "System of record; transactional outbox")
  ContainerDb(redis, "Redis Cache", "Optional in-memory cache", "Directory index, consent-status cache, session cache, rate-limit counters")
  ContainerDb(obj, "Object Storage", "S3-compatible", "PHI media: intake audio, rx voice/photo inputs, lab reports (per-module prefixes)")

  System_Ext(sms, "SMS / OTP Gateway", "EXT-001")
  System_Ext(llm, "LLM / AI Provider", "EXT-002")
  System_Ext(wa, "WhatsApp Business API", "EXT-003")
  System_Ext(upi, "UPI Payment Gateway", "EXT-004")

  Rel(spa_patient, gateway, "HTTPS", "TLS 1.2+; phone OTP + JWT + per-action consent")
  Rel(spa_partner, gateway, "HTTPS", "TLS 1.2+; credential-verified JWT")
  Rel(spa_operator, gateway, "HTTPS", "TLS 1.2+; MFA + RBAC")
  Rel(gateway, backend, "Internal HTTP / in-process", "JWT + RBAC scope")
  Rel(backend, worker, "Outbox rows", "poll + ack")
  Rel(backend, db, "SQL", "own schema only")
  Rel(backend, redis, "get/set/del", "optional cache")
  Rel(backend, obj, "PUT/GET presigned", "media refs")
  Rel(backend, sms, "REST", "OTP delivery (EXT-001)")
  Rel(backend, llm, "REST", "transcribe / structure / draft (EXT-002)")
  Rel(backend, wa, "REST + signed webhook", "template send + delivery callbacks (EXT-003)")
  Rel(backend, upi, "REST + HMAC webhook", "initiate + status (EXT-004)")
  Rel(wa, backend, "Signed webhook", "delivery-status callbacks (notifications only)")
  Rel(upi, backend, "HMAC-signed webhook", "payment status (fraud-risk exception path only)")
```

### 2.2 Level 3 - Backend component diagram

```mermaid
C4Component
  title CareSetu Backend components (Level 3)

  Container_Boundary(backend, "CareSetu Backend (FastAPI modular monolith)") {
    Component(gw, "API Gateway / Edge", "FastAPI middleware", "TLS, rate-limit (OTP/auth/intake), JWT verify, RBAC scope enforcement, request validation, upload scan trigger")
    Component(m1, "MOD-001 Identity & Access (IAM)", "FastAPI module", "FEAT-001; OTP, sessions, RBAC, credential accounts")
    Component(m2, "MOD-002 Partner Lifecycle & Directory", "FastAPI module", "FEAT-004/005/014/015; activation gating, directory")
    Component(m3, "MOD-003 Longitudinal Health Record", "FastAPI module", "FEAT-002(record)/003/018; chronic metrics, access history")
    Component(m4, "MOD-004 Consent & Access Control", "FastAPI module", "FEAT-002(consent)/020; consent lifecycle, egress authorization")
    Component(m5, "MOD-005 Intake & AI Orchestration", "FastAPI module", "FEAT-006/007/009(draft); EXT-002 orchestration, PHI-minimized egress")
    Component(m6, "MOD-006 Care Case & E-Prescription", "FastAPI module", "FEAT-008/009; handshake, rx lifecycle, doctor approval gate")
    Component(m7, "MOD-007 Diagnostics & Lab Reports", "FastAPI module", "FEAT-010/011; bookings, report match & file")
    Component(m8, "MOD-008 Pharmacy Fulfillment", "FastAPI module", "FEAT-012/013; routing, out-of-stock, delivery failure choices")
    Component(m9, "MOD-009 Settlement & Payments", "FastAPI module", "FEAT-016/017; outcome recording, UPI exception path")
    Component(m10, "MOD-010 Notifications", "FastAPI module", "FEAT-019; WhatsApp templates, in-app inbox, scheduling")
    Component(m11, "MOD-011 Audit", "FastAPI module", "FEAT-020(audit)/003; append-only hash chain, tamper detection")
    Component(m12, "MOD-012 Doctor Console seam", "FastAPI module", "doctor patients list + detail (facade-only, no schema)")
    Component(dispatcher, "Async Dispatcher / Scheduler", "Python asyncio", "outbox consumers, idempotent fan-out, APScheduler cron")
  }
  ContainerDb(db, "PostgreSQL", "11 private schemas + outbox tables")
  ContainerDb(redis, "Redis Cache", "optional")
  ContainerDb(obj, "Object Storage", "S3-compatible PHI media")
  System_Ext(sms, "EXT-001 SMS/OTP")
  System_Ext(llm, "EXT-002 LLM/AI")
  System_Ext(wa, "EXT-003 WhatsApp")
  System_Ext(upi, "EXT-004 UPI GW")

  Rel(gw, m1, "validate_token / resolve_scope")
  Rel(m3, m4, "check_consent(patient, scope, counterparty)")
  Rel(m6, m5, "get_finalized_pre_summary")
  Rel(m6, m3, "read_consented_history")
  Rel(m8, m6, "get_approved_prescription")
  Rel(m7, m3, "get_consented_patient")
  Rel(m10, m1, "resolve_contact(phone, language)")
  Rel(m10, m6, "get_rx_schedule")
  Rel(m2, m1, "create_credential_account / activate role")
  Rel(m12, m4, "check_consent / standing-grant lookup")
  Rel(m12, m6, "care cases (Current/Past grouping)")
  Rel(m12, m1, "patient identity profile enrichment")
  Rel(m1, sms, "send OTP")
  Rel(m5, llm, "transcribe / structure / draft")
  Rel(m10, wa, "template send; receive signed callbacks")
  Rel(m9, upi, "initiate; receive HMAC webhooks")
  Rel(m1, db, "iam schema")
  Rel(m2, db, "partner schema")
  Rel(m3, db, "health schema")
  Rel(m4, db, "consent schema")
  Rel(m5, db, "intake schema")
  Rel(m6, db, "care schema")
  Rel(m7, db, "diagnostics schema")
  Rel(m8, db, "fulfillment schema")
  Rel(m9, db, "settlement schema")
  Rel(m10, db, "notify schema")
  Rel(m11, db, "audit schema")
  Rel(dispatcher, db, "poll outbox tables only; never authors events")
  Rel(m5, obj, "audio / photo refs")
  Rel(m7, obj, "report uploads")
  Rel(m6, obj, "doctor input media")
```

---

## 3. Internal Module Specifications

_(Each module owns its data, its schema, and its state transitions; cross-module access is only via the module facade (sync) or events (async).)_

---

### 3.1 Module: `MOD-001` Identity & Access (IAM)

- **Module ID:** `MOD-001`
- **Primary Scope:** Patient identity (phone-OTP registration, stable identity per phone, duplicate-resolution), OTP challenge lifecycle, session JWT issuance/validation, partner credential accounts, operator MFA, and the RBAC role/scope registry enforced at the edge.
- **Traceability Link:** `FEAT-001`, `FEAT-005`(profile photo), `FEAT-014`(accounts), `FEAT-015`(operator MFA), `FEAT-003`(RBAC), `NFR-SEC-002`, `NFR-SEC-003`, `NFR-SEC-004`, `EXT-001`, `ADR-0020`

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** Relational - PostgreSQL schema `iam`: `iam_identities` (phone_e164 unique, status, lockout_failed_attempts + lockout_until), `iam_otp_challenges` (OTP hashed, single-use, TTL 5 min, 5-attempt budget, cooldown), `iam_sessions` (jti, expiry, scope, refresh_token_hash + refresh_expires_at), `iam_role_grants` (patient/partner/operator), `iam_patient_profiles` (one row per identity: name, age, gender, preferred_language, area, emergency_contact, nullable photo ref), `iam_outbox`.
- **Caching Strategy:** Session/scope claims cached in Redis (TTL); OTP resend cooldown & brute-force counters in Redis (fallback to SQL counters if Redis absent).
- **Data Isolation Rule:** Private `iam` schema; no other module reads `iam` tables. Identity resolution, token validation, and role/scope checks are exported via the IAM facade only.

#### 2. Inbound & Outbound Interfaces

- **Inbound Sync APIs:** `register_patient(phone)`, `verify_otp(phone, otp)`, `resend_otp(phone)`, `issue_session`, `refresh_session`, `validate_token(jwt) → scope`, `resolve_identity(phone)`, `resolve_actor(actor_id)`, `create_credential_account(partner_id, type)`, `set_actor_status(actor_id, active|suspended)`, `save_patient_profile(identity_id, ...)` (idempotent upsert, one row per identity), `get_patient_profile(identity_id)`, plus the profile-photo surface `save_patient_photo(...)`, `get_patient_photo(identity_id)`, `delete_patient_photo(identity_id)` behind `POST`/`GET`/`DELETE /v1/me/photo` (`ADR-0020`; the bytes live in the private `profile-media` bucket, only the key on the profile row).
- **Inbound Events Subscribed:** `partner.activated` (from `MOD-002` → activate partner role), `partner.rejected` (→ revoke/deny role).
- **Outbound Events Published:** `patient.registered`, `patient.verified`, `patient.auth_failed`, `otp.sent`, `otp.failed`.

#### 3. Core Business Logic & State Machines

- **Identity state machine:** `[Unverified] → [Active] → [Suspended]`; re-registration with existing phone resolves to the existing identity (never a duplicate - `FEAT-001` Rule 1, baseline `GAP-001`).
- **Phone normalization:** input is a 10-digit Indian mobile number, normalized server-side to E.164 `+91XXXXXXXXXX`; anything else is rejected with a clear validation error, the country code is derived server-side and never trusted from the client, and the canonical form is stored as `phone_e164` (unique).
- **OTP challenge machine:** `[Pending] → [Verified] | [Expired] | [Failed]`; single-use, 5-minute TTL, 5-attempt budget per challenge (a wrong guess decrements the budget but does not kill the code; the challenge is spent at 0 with a "request a new code" response), latest-wins resend (invalidates the pending challenge), in-app resend cooldown ≥ 60 s per phone measured from the last issuance, values hashed at rest and never logged.
- **Brute-force lockout (a counter, never identity state):** 10 consecutive verification failures across challenges → 15-minute temporary phone lockout, carried as the `lockout_failed_attempts` + `lockout_until` columns on `iam_identities` (never as the identity lifecycle status), enforced on `verify_otp`, `resend_otp`, and the existing-phone login branch of `register_patient` (a locked or cooldown-active phone is refused at the begin-or-resume entry, no fresh challenge issued and no SMS sent), reset by a successful verification or by the next failure once the window has fully elapsed (a failure after the lockout lifts starts a fresh streak). Distinct from the `Suspended` identity status, which stays reachable only via `set_actor_status` (Phase 5).
- **Session machine:** after successful verification the module issues an access JWT with a ~15-minute TTL carrying `jti`, expiry, and the scope claim, plus an opaque refresh token stored server-side with a ~30-day sliding lifetime, rotated on every refresh; the refresh path is fully independent of SMS. The refresh seam is backend-only: an internal rotation path with no HTTP route, no frontend consumer, and no lifecycle outbox event (its only outbox write is the `patient.auth_failed` replay audit). The seam stays backend-only because no consumer needs an HTTP refresh route in Phase 2 - exposing one would widen the auth attack surface for a caller that does not exist (PHASE-2 REM T10 #82).
- **Access-denial boundary:** a refusal on a protected route with an authenticated caller (403, insufficient scope or missing role) publishes `patient.auth_failed` (reason `access_denied`) to the iam outbox in its own transaction so the denial is auditable; an anonymous denial (401) has no identity to attribute and stays log-only - no outbox write (PHASE-2 REM T7 #87).
- **RBAC scope registry:** `patient`, `partner`, and `operator` scopes are reserved in the registry from Phase 2 so the edge has one source of truth for scope; only the `patient` scope is reachable in Phase 2 - no token is minted with `partner` or `operator` until the credential accounts (MOD-002, Phase 5) and operator MFA (Phase 5) exist.
- **Partner phone-OTP login (FEAT-014, ADR-0016):** runs on dedicated `POST /v1/auth/partner/*` routes that reuse the unchanged OTP challenge machine; the session mint requires a phone-verified identity, and renewal stays open for `[Registered]` / `[Under Verification]` / `[Rejected]` partners, refused only for suspended identities. The pre-activation restriction is enforced by the partner self-service routes, not a distinct login kind, and no new event name is registered - OTP issuance reuses `otp.sent` and partner phone verification is silent.

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio).
- **Framework:** FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async).
- **Persistence Layer:** PostgreSQL (`iam` schema); optional Redis for counters/cache; no paid frameworks (`NFR-001`).
- **External:** `EXT-001` SMS/OTP via server-side API key; outbound REST, ≤ 10 s timeout, 3 retries with backoff.

#### 5. Module NFR Allocation

- **Latency SLA:** `validate_token` p95 < 100 ms at the edge; `verify_otp` p95 < 400 ms (dominated by SMS best-effort).
- **Availability Target:** Best-effort (no uptime SLA per `NFR-004`); OTP outage never bricks existing sessions (refresh path independent of SMS).
- **Per-Module NFRs:** Rate-limit OTP/auth endpoints (`NFR-SEC-004`); 100% of consent/access acts traceable to an actor (feeds `KPI-006`).

---

### 3.2 Module: `MOD-002` Partner Lifecycle & Directory

- **Module ID:** `MOD-002`
- **Primary Scope:** Open partner registration, credential submission & verification gating (`REQ-028`), operator verification workflow, activation state, provider directory search/filter (distance, active-only), provider profiles & credential display with expiry/revocation deactivation.
- **Traceability Link:** `FEAT-004`, `FEAT-005`, `FEAT-014`, `FEAT-015`, `ACT-002/003/004/005`, `NFR-SEC-003`, `ADR-0011`, `ADR-0012`, `ADR-0020`, `ADR-0021`, `ADR-0022`, parent #599

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** Relational - PostgreSQL schema `partner`: `partner_profiles` (type: doctor|lab|chemist, plus the doctor-facing `photo_ref` and practice/consultation-fee fields from `v8.14`), `partner_credentials` (registration/license refs, verified flag, expiry), `partner_verifications` (queue, status, decision), `directory_index` (geo, specialties, active flag), `service_areas`, `partner_outbox`, and `partner_pin_centroids` (PIN centroid table for the practice position). A doctor's photo bytes live in the private `profile-media` bucket under the `doctor/` prefix, never in SQL (`ADR-0020`).
- **Caching Strategy:** Directory index / search results cached in Redis (TTL, invalidated on activation/revocation); only **activated** partners appear in search (`FEAT-004` Rule 1, `REQ-028`). The directory's geo point reflects the current declared address at the time of section saves (`ADR-0021`); the point is derived from the PIN centroid (`ADR-0022`).
- **Data Isolation Rule:** Private `partner` schema; directory reads by patients go through the `MOD-002` search facade, never direct SQL.

#### 2. Inbound & Outbound Interfaces

- **Inbound Sync APIs:** `register_partner(profile, credentials)`, `submit_credentials`, `list_verification_queue(operator)`, `operator_decision(partner, approve|reject)`, `search_directory(query, filters, geo)`, `get_provider_profile(partner)`, `invalidate_credential(partner, reason)`, plus the doctor console Profile area: section write operations for practice, address, about, and notifications (the four section writes), `update_doctor_photo(...)`, `get_doctor_photo(doctor_id)`, `delete_doctor_photo(doctor_id)`, and the consultation-fee editor (`ADR-0020`, `FEAT-005`). The directory entry's geo point is derived and written on address/practice section saves (`ADR-0021`, `ADR-0022`).
- **Inbound Events Subscribed:** (none external; driven by sync calls from operator/partner channels).
- **Outbound Events Published:** `partner.registered`, `partner.verification_started`, `partner.credential_reviewed`, `partner.activated`, `partner.rejected`, `credential.invalidated`, `directory.search` (analytics), `partner.selected` (analytics).

#### 3. Core Business Logic & State Machines

- **Partner lifecycle machine:** `[Registered] → [Under Verification] → [Active] | [Rejected]`; `[Active] → [Credential Revoked] → [Inactive]` on expiry/revocation (`FEAT-005`, `FEAT-014`).
- **Verification logic:** automated checks with manual review for flagged cases (baseline `AMB-003`); queue prioritised by registration age (`KPI-004`).

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio).
- **Framework:** FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async).
- **Persistence Layer:** PostgreSQL (`partner` schema); Redis for search index.
- **Constraint:** Geospatial search within Daltonganj + peri-urban scope (`REQ-008`) - PostGIS optional, SQL range/point fallback at cost floor.

#### 5. Module NFR Allocation

- **Latency SLA:** Directory search p95 < 250 ms (cached); profile view p95 < 200 ms.
- **Availability Target:** Best-effort (`NFR-004`).
- **Per-Module NFRs:** Activation-cycle target ≤ 48 h median (`KPI-004`); every `approve`/`reject` decision audited (`FEAT-015`, `FEAT-020`).

---

### 3.3 Module: `MOD-003` Longitudinal Health Record (LHR)

- **Module ID:** `MOD-003`
- **Primary Scope:** The patient's single longitudinal record - record entries, chronic metric logging (BP/sugar), follow-up plans, record access history, the patient's own-record view (`FEAT-003`), and the patient-authored health background (snapshot + metric history) surfaced to a doctor under the `health_background` consent scope. It stores but never _shares_: all sharing is consent-gated via `MOD-004`.
- **Traceability Link:** `FEAT-002`(record), `FEAT-003`, `FEAT-018`(metrics), `NFR-002`, `NFR-004`, `REQ-021`, `ADR-0018`

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** Relational - PostgreSQL schema `health`: `patient_records`, `record_entries` (clinical entries attached from other modules via events), `chronic_metrics` (bp/sugar, timestamp, out-of-range flag), `follow_up_plans`, `record_access_history`, plus the doctor-console batch's patient-authored `health_background_snapshots` and `health_background_metrics` (`ADR-0018`); PHI media refs point into object storage (owned prefixes).
- **Caching Strategy:** Read-heavy own-record views cached in Redis; record-access gating cached via `MOD-004` consent status.
- **Data Isolation Rule:** Private `health` schema; the ONLY legal readers are the record owner (`FEAT-003` Rule 1) or a partner with a live consent grant checked against `MOD-004`; never queried directly by other modules.

#### 2. Inbound & Outbound Interfaces

- **Inbound Sync APIs:** `create_record(patient_id)`, `get_own_record(patient_id)`, `get_access_history(patient_id)`, `log_metric(patient_id, type, value)`, `read_consented_history(patient_id, scope, counterparty, consent_token)`, `get_follow_up_plan(patient_id)`, plus the health-background surface: `save_health_background(...)`, `append_health_background_metric(...)`, and `read_consented_health_background(...)` (`ADR-0018`).
- **Inbound Events Subscribed:** `patient.registered` (create shell), `consent.granted/revoked` (update effective sharing scope), `report.filed`, `prescription.issued`, `prescription.delivered`, `metric.logged` (self), `settlement.recorded` (attach to record).
- **Outbound Events Published:** `record.accessed`, `record.denied`, `metric.logged`, `metric_out_of_range`, `follow_up.due` (to scheduler / `MOD-010`). The health background adds **no** new event name - it rides the existing consent and record-access envelopes (`ADR-0018`).

#### 3. Core Business Logic & State Machines

- **Metric log machine:** `[Log: Due] → [Log: Recorded] → [Log: Acknowledged in Loop]`; out-of-range values stored and surfaced, **no automated clinical action** (`REQ-033`).
- **Record lifecycle:** record created on `patient.registered`; retained for account life (deletion/retention open `GAP-005`/`GAP-013`, operator-mediated).

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio).
- **Framework:** FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async).
- **Persistence Layer:** PostgreSQL (`health` schema); object storage for attachments.

#### 5. Module NFR Allocation

- **Latency SLA:** Own-record view p95 < 250 ms; `read_consented_history` p95 < 300 ms (includes consent check).
- **Availability Target:** Best-effort (`NFR-004`); **durability floor applies here** - daily backup (RPO ≤ 24 h), monthly restore validation (`GAP-012`).
- **Per-Module NFRs:** 100% of record accesses logged (`KPI-006`); only owner/consented-partner reads (RBAC + consent, `NFR-002`).

---

### 3.4 Module: `MOD-004` Consent & Access Control

- **Module ID:** `MOD-004`
- **Primary Scope:** The consent registry and per-action consent lifecycle - request, grant, revoke, versioning - plus the **egress authorization gate**: any PHI share or egress (to partners or to `EXT-002`) is authorised only with a live recorded consent, and every authorization is logged.
- **Traceability Link:** `FEAT-002`(consent), `FEAT-020`(consent lifecycle), `NFR-SEC-006`, `NFR-D02`, `NFR-002`, `KPI-006`

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** Relational - PostgreSQL schema `consent`: `consents` (patient_id, counterparty_type/id, record_scope, status, version), `consent_events` (requested/granted/revoked), `egress_log` (what PHI left the boundary, when, to whom, via which action).
- **Caching Strategy:** Consent-status cache in Redis (keyed patient+scope+counterparty), invalidated on grant/revoke; revocation is immediately effective.
- **Data Isolation Rule:** Private `consent` schema; no module reads consent tables directly - they call `check_consent()`. `MOD-003` and `MOD-005` MUST pass a live consent before any share/egress (`NFR-SEC-006`).

#### 2. Inbound & Outbound Interfaces

- **Inbound Sync APIs:** `request_consent(patient, counterparty, scope)`, `grant_consent`, `revoke_consent`, `check_consent(patient, scope, counterparty) → allowed:bool, consent_id, scope`, `list_consents(patient)`, `list_egress_log(patient)`.
- **Inbound Events Subscribed:** `patient.registered` (create empty consent profile).
- **Outbound Events Published:** `consent.requested`, `consent.granted`, `consent.revoked`, `consent.egress_authorized` (→ `MOD-011` audit).

#### 3. Core Business Logic & State Machines

- **Consent machine:** `[Requested] → [Granted] → [Revoked]`; revocation stops all future sharing with the counterparty and is recorded (`FEAT-002` Rule / `NFR-COMP-002`); re-grant creates a new version (`NFR-D02` versioning, open `GAP-005`/`GAP-013`).
- **Consent-at-pick (#443/#480, widened #663):** the intake facade's `pick_doctor` write is the patient's deliberate multi-grant moment - it mints the `consultations`, `prescriptions`, and `health_background` standing grants on the caller's open connection inside the same transaction as the doctor assignment (`grant_consent_on`), so all three grants and the assignment commit together or not at all. The pick result reports the `consultations` grant only (unchanged response contract), and the consent cache for all three scopes is invalidated only after that transaction commits (ADR-0004 discipline unchanged).
- **Egress rule:** `check_consent()` is evaluated on every share and every LLM egress; a denial short-circuits the requesting module.
- **Counterparty display names:** `ConsentView` and `EgressLogEntry` each carry an optional, nullable `counterparty_display_name` beside the unchanged `counterparty_id` (#648). It is enrichment of an id, never the authorization - an unbound seam, a raising seam, and an unresolvable counterparty all leave it null, and the id stays on the wire so a receipt keeps its precision. Resolution is an optional keyword-only resolver callable bound at the composition root, never a cross-module import, so this module stays ignorant of the module that owns the names.

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio).
- **Framework:** FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async).
- **Persistence Layer:** PostgreSQL (`consent` schema); Redis consent cache.

#### 5. Module NFR Allocation

- **Latency SLA:** `check_consent` p95 < 50 ms (hot path called by every share).
- **Availability Target:** Best-effort; revocation must be durably written before the grant is treated as inactive.
- **Per-Module NFRs:** 100% of consent actions recorded (`KPI-006`); consent lifecycle per DPDP baseline (open `GAP-005`/`GAP-013`).

---

### 3.5 Module: `MOD-005` Intake & AI Orchestration

- **Module ID:** `MOD-005`
- **Primary Scope:** Symptom intake capture (voice + text, English + Hindi), upload resilience, LLM orchestration (transcribe → structure → clinical pre-summary), AI e-prescription drafting input, low-confidence fallback, and **PHI-minimized, consent-gated, budget-metered** egress to `EXT-002`.
- **Traceability Link:** `FEAT-006`, `FEAT-007`, `FEAT-009`(draft), `EXT-002`, `NFR-001`, `NFR-PERF-002`, `NFR-PERF-003`, `NFR-SEC-006`, `AMB-006`

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** Relational - PostgreSQL schema `intake`: `intakes` (mode voice|text, language, status), `pre_summaries` (structured fields, confidence, review state), `ai_jobs` (provider, tokens, ₹cost, status), `media_refs`; audio/photos in object storage under `intake/` and `rx_input/` prefixes.
- **Caching Strategy:** Pre-summaries cached for doctor view; AI cost meter counters in Redis (persisted to `ai_jobs`).
- **Data Isolation Rule:** Private `intake` schema; other modules read pre-summaries only via the facade.

#### 2. Inbound & Outbound Interfaces

- **Inbound Sync APIs:** `submit_intake(patient, mode, language, media|text)`, `get_intake`, `get_pre_summary(intake_id)`, `mark_pre_summary_reviewed(intake_id, doctor)`, `request_rx_draft(doctor_input_ref, pre_summary_ref, history_summary)`, `record_composer_opened(patient, trace_id)` (the funnel's entry step - writes one telemetry outbox row and no clinical content, B4e #721).
- **Inbound Events Subscribed:** `intake.captured` (self-trigger → async AI pipeline), `intake.started` (self: telemetry-only log + count, T05 #369).
- **Outbound Events Published:** `intake.started`, `intake.composer_opened` (funnel entry at composer open - precedes capture, B4e #721), `intake.captured`, `intake.retry_requested`, `intake.doctor_assigned` (care-attribution edge at the pick, B4d #720), `pre_summary.ready`, `pre_summary.low_confidence`, `ai_job.queued` (the enqueue side of the pipeline, B5 #729), `ai_job.completed`, `ai_job.failed`, `ai_egress.recorded`, `ai_egress.prompt_injection_detected` (advisory pre-egress screen finding - categories and a score only, #780).

#### 3. Core Business Logic & State Machines

- **Intake machine:** `[Captured] → [Structuring] → [Ready for Review] | [Re-record]` (poor/too-short audio prompts re-record, never silent proceed - `FEAT-006`, `NFR-PERF-002`).
- **Pre-summary machine:** `[Draft] → [Reviewed] → [Final]`; low confidence (< threshold, `AMB-006`) forces `[Review required]` - flagged "low confidence - verify" and never presented as verified (`FEAT-007`).
- **LLM degradation:** ≤ 30 s timeout, 3 retries with backoff; on timeout/failure/low confidence → degrade to forced doctor review; external failure never blocks the care loop (`NFR-PERF-003`).

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio).
- **Framework:** FastAPI + Pydantic v2; `httpx` for LLM calls.
- **Persistence Layer:** PostgreSQL (`intake` schema); object storage for media.
- **Constraint:** `EXT-002` freemium tier; monthly token/₹ budget meter, observe-and-warn (PS-10, #408) - reports against `NFR-001`, never blocks a call; egress carries only intake/prescription context - never the full record (`NFR-SEC-006`).

#### 5. Module NFR Allocation

- **Latency SLA:** Capture ack p95 < 2 s (upload resilience ≥ 1 Mbps, 3 auto-retries); LLM call p95 ≤ 30 s (async, never in user-critical path).
- **Availability Target:** Best-effort; AI pipeline failure degrades to doctor-review path, never blocks intake.
- **Per-Module NFRs:** AI spend metered to `NFR-001` budget; every LLM egress consent-gated + audited (`KPI-006`).

---

### 3.6 Module: `MOD-006` Care Case & E-Prescription

- **Module ID:** `MOD-006`
- **Primary Scope:** The consult orchestration handshake (doctor-initiated handshake, baseline `CFL-003` **resolved**), case stage machine, e-prescription lifecycle (AI draft → doctor review/edits → revision-freeze approval gate → issued), and the **hard rule that no prescription is ever issued without doctor approval** (`REQ-023`).
- **Traceability Link:** `FEAT-008`, `FEAT-009`, `ACT-002`, `EXT-002`(draft via `MOD-005`), `NFR-SEC-003`, `RISK-EVAL-003`/`CFL-002`
- **Baseline Resolutions:** AI-assisted drafting posture confirmed as drafting-assistant-only under the licensed doctor's authority (ADR-0015, resolves `CFL-002`/`RISK-EVAL-003`); doctor-initiated handshake delivered (resolves `CFL-003`/`GAP-003`); issued-prescription approval contract frozen via revision-freeze approval, `verification_declaration` and `edited_yn` (ADR-0014).

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** Relational - PostgreSQL schema `care`: `care_cases` (patient_id, doctor_id, pre_summary_id NOT NULL, stage, forced_review, closed_at, close_reason), `care_prescriptions` (case_id, status, source, issued_at, attributed_doctor), `care_rx_items` (rx_id, name, dose, duration), `care_rx_approvals` (rx_id, doctor_id, decision, reason, edited_yn, verification_declaration boolean, declared_at, revision snapshot ref), `care_doctor_inputs` (case_id, input_type voice|photo, media_ref, sensitive_class); doctor input media in object storage under `rx_input/`.
- **Caching Strategy:** Doctor's pending-cases list cached in Redis; prescription (post-approval) cached for fulfilment read.
- **Data Isolation Rule:** Private `care` schema; `MOD-008` reads approved prescriptions via the doctor-scoped `PrescriptionFacade.get_approved_prescription` (the facade split landed in the Phase 8 review-close - #432/#434).

#### 2. Inbound & Outbound Interfaces

- **Inbound Sync APIs:** Case-console facade (`CaseConsoleFacade` - #432/#434): `mark_consult_complete(doctor, case_id)`, `get_case(doctor, case_id)`, `list_doctor_cases(doctor)`, `submit_doctor_input(doctor, case_id, input_type, media_ref)`, `close_case_without_rx(doctor, case_id, close_reason)` (terminal `[Case: Closed]`, publishes `case.closed`). Prescription facade (`PrescriptionFacade`): `create_rx_draft(case_id, doctor, source, items)` (drafting cap: two AI drafts per care case), `save_rx_revision(case_id, rx_id, doctor, rx_items)`, `approve_prescription(case_id, rx_id, doctor, verification_declaration)`, `reject_prescription(case_id, rx_id, doctor, reason)`, `get_approved_prescription(rx_id, doctor)` (doctor-scoped - a foreign doctor reads not-found).
- **Inbound Events Subscribed:** `pre_summary.ready` (real case birth - the review-close consumer writes the care case in the same transaction as the consumed-event mark), `pre_summary.low_confidence` (record-and-surface `forced_review` flag on the matching case), `report.filed` (case-context seam, Phase 9).
- **Outbound Events Published:** `case.consult_complete`, `case.closed`, `prescription.draft_created`, `prescription.reviewed`, `prescription.approved`, `prescription.rejected`, `prescription.issued`.
- **Event Wiring (PHASE-8 T08 #424 + review-close #428):** `register_handlers` in `care/adapters/__init__.py` owns the producer payload models for **all seven** case/rx events care publishes, incl. `prescription.issued` (the producer owns its registry contract; MOD-003 consumes it through its own tolerant mirror, so the row payload is reconstructed with a typed model before fan-out) and subscribes to the three inbound events as ledgered seams. The case-birth write for `pre_summary.ready` consumes the producer-carried patient identity - the payload is enriched with `patient_id` (intake producer + care's tolerant consumer mirror, review-close #428); a legacy in-flight `pre_summary.ready` without patient identity degrades to the telemetry-only log instead of crashing.

#### 3. Core Business Logic & State Machines

- **Case machine:** `[Case: Pre-Summary] → (consult complete milestone) → [Case: Prescription Pending] → (close) → [Case: Closed]`; the one-action handshake **requires a finalized pre-summary** (`FEAT-008` edge case); `closed` is terminal and only the doctor's deliberate close-without-prescription reaches it (`case.closed`).
- **Prescription machine:** `[Rx: Draft] → [Rx: Doctor Reviewed] → [Rx: Approved & Issued → Fulfilled]` with branch `[Rx: Rejected]`; **revision-freeze approval** freezes exactly the doctor's saved working revision (never the raw AI draft snapshot, ADR-0014); approval requires the `verification_declaration` assertion (`REQ-023`); `edited_yn` is derived on issuance comparing the issued revision to the immutable draft snapshot (`FEAT-009`); a rejected draft never auto-closes the case.

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio).
- **Framework:** FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async).
- **Persistence Layer:** PostgreSQL (`care` schema); object storage for doctor inputs.
- **Constraint:** Draft comes from `MOD-005` (`request_rx_draft` seam, drafting cap: two AI drafts per care case); issuance authority stays with the licensed doctor (ADR-0015, baseline `CFL-002`/`RISK-EVAL-003` resolved).

#### 5. Module NFR Allocation

- **Latency SLA:** Handshake + stage transition p95 < 300 ms; approval submission p95 < 300 ms.
- **Availability Target:** Best-effort (`NFR-004`).
- **Per-Module NFRs:** Zero prescriptions issued without doctor approval (hard gate, `REQ-023`); every issuance/rejection audited (`FEAT-020`, `KPI-006`).

---

### 3.7 Module: `MOD-007` Diagnostics & Lab Reports

- **Module ID:** `MOD-007`
- **Primary Scope:** Diagnostics booking (home pickup / partner lab / direct fallback), sample pickup orchestration, lab report upload, **order-ID + patient matching before filing** (wrong-upload protection, `RISK-002`), and filing into the patient's record. Filing only - no baseline parsing (`REQ-026` deferred).
- **Traceability Link:** `FEAT-010`, `FEAT-011`, `ACT-001`, `ACT-003`, `NFR-SEC-004`, `RISK-002`, `GAP-004`/`GAP-008`

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** Relational - PostgreSQL schema `diagnostics`: `diagnostic_orders` (patient, lab, mode, state), `sample_pickups`, `lab_reports` (status, matched, filed), `report_uploads` (uploader_type lab|patient, checksums), `upload_matches` (match_method); report files in object storage under `reports/` (scan before filing).
- **Caching Strategy:** Pending-order lists for labs; report status cached.
- **Data Isolation Rule:** Private `diagnostics` schema; filed reports are handed to `MOD-003` via event, never written into `health` directly by `MOD-007`.

#### 2. Inbound & Outbound Interfaces

- **Inbound Sync APIs:** `book_diagnostic(patient, lab, mode)`, `confirm_pickup(order)`, `collect_sample(order)`, `upload_report(order, uploader, file)`, `confirm_report_match(order, patient_confirmation)`, `get_order(order_id)`.
- **Inbound Events Subscribed:** (none external; driven by patient/lab channels).
- **Outbound Events Published:** `diagnostic.order_booked`, `sample.collected`, `report.uploaded`, `report.matched`, `report.filed`, `report.rejected_mismatch`, `diagnostic.fallback_used`.

#### 3. Core Business Logic & State Machines

- **Order machine:** `[Order: Booked] → [Order: Sample Collected] → [Order: Result Pending] → [Order: Result Filed]`; `[Booked] → [Cancelled]` (via `MOD-009`).
- **Report machine:** `[Report: Uploaded] → [Report: Matched] → [Report: Filed]` | `[Report: Rejected]` - matching = order-ID binding + patient confirmation (baseline `GAP-004`/`GAP-008`); a mismatch is rejected visibly and never filed (`FEAT-011`, `RISK-002`).

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio).
- **Framework:** FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async).
- **Persistence Layer:** PostgreSQL (`diagnostics` schema); object storage for reports; upload scanning at the edge (`NFR-SEC-004`).
- **Constraint:** No critical-value escalation (`REQ-033`); no baseline parsing (`REQ-026`).

#### 5. Module NFR Allocation

- **Latency SLA:** Booking p95 < 300 ms; upload ack p95 < 2 s (resilient upload).
- **Availability Target:** Best-effort (`NFR-004`).
- **Per-Module NFRs:** **0 report mis-attachments** (`KPI-003`); every upload matched to order + patient before filing.

---

### 3.8 Module: `MOD-008` Pharmacy Fulfillment

- **Module ID:** `MOD-008`
- **Primary Scope:** Routing approved e-prescriptions to the patient's chosen/nearest chemist (`REQ-027`), zero-inventory fulfilment status tracking, out-of-stock & partial-fulfilment workflows, and delivery/pickup failure handling with patient choice.
- **Traceability Link:** `FEAT-012`, `FEAT-013`, `ACT-001`, `ACT-004`, `GAP-007`

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** Relational - PostgreSQL schema `fulfillment`: `fulfillment_orders` (rx_id, chemist_id, route_basis, state), `fulfillment_events` (preparing/out_for_delivery/delivered), `out_of_stock_items` (item_ids), `patient_choices` (partial|cancel, off_platform|platform retry).
- **Caching Strategy:** Fulfilment status cache for patient/chemist status views.
- **Data Isolation Rule:** Private `fulfillment` schema; reads the approved prescription only via `MOD-006` facade.

#### 2. Inbound & Outbound Interfaces

- **Inbound Sync APIs:** `route_prescription(rx_id, chemist_id, basis)`, `update_fulfillment(order, status)`, `report_out_of_stock(order, item_ids)`, `record_patient_choice(order, choice)`, `report_delivery_failure(order, reason)`, `record_retry_path(order, path)`.
- **Inbound Events Subscribed:** `prescription.approved` (initiate routing).
- **Outbound Events Published:** `prescription.routed`, `order.preparing`, `order.out_for_delivery`, `order.delivered`, `out_of_stock.notified`, `patient_choice.partial`, `patient_choice.cancel`, `delivery.failure`, `retry_path.selected`.

#### 3. Core Business Logic & State Machines

- **Fulfilment machine:** `[Rx: Approved] → [Rx: Routed] → [Rx: Preparing] → [Rx: Out for Delivery] → [Rx: Delivered]`; from `[Preparing]` branch to `[Rx: Partial] | [Rx: Cancelled]` on out-of-stock; `[Delivery: Failed] → [Delivery: Off-Platform Retry] | [Delivery: Platform Retry]`.
- **Patient-choice rule:** patient is always notified and always chooses (`FEAT-013` Rule 1); no time-bound partner SLA (baseline `GAP-007`, latency measured for `KPI-008`).

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio).
- **Framework:** FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async).
- **Persistence Layer:** PostgreSQL (`fulfillment` schema).

#### 5. Module NFR Allocation

- **Latency SLA:** Status update p95 < 200 ms; routing p95 < 300 ms.
- **Availability Target:** Best-effort (`NFR-004`).
- **Per-Module NFRs:** Fulfilment success rate tracked (`KPI-002`); every out-of-stock/delivery event notified to the patient.

---

### 3.9 Module: `MOD-009` Settlement & Payments

- **Module ID:** `MOD-009`
- **Primary Scope:** Recording settlement outcomes (cash/UPI direct - the primary path), the **platform-facilitated UPI exception** for fraud-risk cases (both parties opt-in + risk signal, baseline `AMB-004`/`CFL-001`), cancellation policy display & records, partner-direct refund records, and UPI webhook verification with idempotency. **Platform holds no funds and processes no refunds** (`REQ-036`).
- **Traceability Link:** `FEAT-016`, `FEAT-017`, `ACT-001`, `ACT-003`, `ACT-004`, `EXT-004`, `NFR-SEC-005`, `RISK-001`

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** Relational - PostgreSQL schema `settlement`: `settlements` (order_ref, type cash|upi|platform_facilitated, amount_paise, status), `payment_intents` (idempotency_key, payment_ref, upi status), `webhook_events` (HMAC-verified, dedupe on payment_ref), `cancellations` (cancelled_by), `refund_records` (partner-direct), `cancellation_policies` (per partner/service).
- **Caching Strategy:** Cancellation policies cached (display at booking); settlement status cached.
- **Data Isolation Rule:** Private `settlement` schema; order context fetched from `MOD-006`/`MOD-007` facades.

#### 2. Inbound & Outbound Interfaces

- **Inbound Sync APIs:** `record_settlement(order, type, amount)`, `initiate_facilitated_payment(order, patient_upi, reason)`, `get_cancellation_policy(provider, service)`, `cancel_order(order, cancelled_by)`, `record_partner_refund(order)`.
- **Inbound Events Subscribed / Webhooks:** `EXT-004` UPI status webhook (HMAC-signed, idempotent replay-safe).
- **Outbound Events Published:** `settlement.recorded`, `platform_payment.initiated`, `payment.webhook_received`, `order.cancelled`, `refund.partner_direct`.

#### 3. Core Business Logic & State Machines

- **Settlement machine:** `[Settlement: Direct] | [Settlement: Platform-Facilitated] → [Settlement: Completed]`; facilitated path requires opt-in + risk signal (`FEAT-016` Scenario 2).
- **Payment-intent machine:** `[Initiated] → [Success] | [Failed] → [Reconciled]` (webhook + polling); idempotency key per order - no double charge; on gateway unavailability → fall back to direct cash/UPI with a risk note (`PRD §5.2`).
- **Cancellation machine:** `[Order: Active] → [Order: Cancelled] → [Refund: Partner-Direct]`; policy shown before booking (`FEAT-017`).

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio).
- **Framework:** FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async).
- **Persistence Layer:** PostgreSQL (`settlement` schema).
- **Constraint:** `EXT-004` server-side API key; HMAC webhook verification (`NFR-SEC-005`); platform never holds funds/refunds (`REQ-036`); receipts are partner-issued (`GAP-010`).

#### 5. Module NFR Allocation

- **Latency SLA:** Settlement record p95 < 200 ms; webhook accept p95 < 100 ms (async processing).
- **Availability Target:** Best-effort; webhook replay-safe and idempotent.
- **Per-Module NFRs:** No double charge (idempotency); fraud-risk exception audited; `RISK-001` mitigated by direct-payment primary posture.

---

### 3.10 Module: `MOD-010` Notifications

- **Module ID:** `MOD-010`
- **Primary Scope:** WhatsApp template notifications (**notifications only** - no interaction/transaction there, `REQ-035`): dosage reminders, 30/90-day re-test nudges, in-app notification inbox, language per patient (`REQ-006`), scheduling, delivery callbacks (signed webhook), and failure retry.
- **Traceability Link:** `FEAT-019`, `FEAT-018`(nudges), `ACT-001`, `EXT-003`, `NFR-SEC-005`, `REQ-035`

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** Relational - PostgreSQL schema `notify`: `notifications` (type dosage|retest_30|retest_90|in_app, channel wa|inapp, status), `notification_schedules` (due timestamps), `delivery_logs` (message_id, status, error_code).
- **Caching Strategy:** Template/language config cached; patient contact cache.
- **Data Isolation Rule:** Private `notify` schema; patient contact (phone + language) fetched via `MOD-001` facade.

#### 2. Inbound & Outbound Interfaces

- **Inbound Sync APIs:** `schedule_notification(patient, type, due)`, `send_now(patient, type, params)`, `list_inbox(patient)`, `mark_read(notification)`.
- **Inbound Events Subscribed / Webhooks:** `EXT-003` delivery-status callback (signature-verified; delivery-status only - must never trigger clinical/transactional workflows, `REQ-035`); `prescription.approved` (dosage schedule), `follow_up.due`, `out_of_stock.notified`, `delivery.failure`, `order.delivered`, `case.consult_complete`.
- **Outbound Events Published:** `notification.sent`, `notification.delivered`, `notification.failed`.

#### 3. Core Business Logic & State Machines

- **Notification machine:** `[Notify: Scheduled] → [Notify: Sent] → [Notify: Delivered] | [Notify: Failed]`; failure logged and retried at the next scheduled slot; repeated failure prompts number confirmation (`FEAT-019` edge case).
- **Language rule:** content language follows patient setting (`REQ-006`).

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio); APScheduler for cron nudges.
- **Framework:** FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async).
- **Persistence Layer:** PostgreSQL (`notify` schema).
- **Constraint:** `EXT-003` bearer token; signed webhook verification (`NFR-SEC-005`); template-only content (WhatsApp template + DLT); best-effort delivery (`NFR-004`).

#### 5. Module NFR Allocation

- **Latency SLA:** Send trigger p95 < 300 ms (async; delivery is best-effort).
- **Availability Target:** Best-effort (`NFR-004`).
- **Per-Module NFRs:** Notifications-only posture (`REQ-035`); inbound callbacks never trigger clinical workflows; sends recorded in audit.

---

### 3.11 Module: `MOD-011` Audit

- **Module ID:** `MOD-011`
- **Primary Scope:** The append-only, hash-chained audit trail covering consent, record access, prescription issuance, report filing, and all regulated acts; tamper-attempt detection; audit views for operator (`FEAT-020`) and patient access-history (`FEAT-003`).
- **Traceability Link:** `FEAT-020`(audit), `FEAT-003`(view), `NFR-D01`, `NFR-D02`, `NFR-002`, `ACT-005`

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** Relational - PostgreSQL schema `audit`: `audit_events` (event_type, actor_id, target_id, scope, timestamp, prev_hash, hash) - **append-only** (DB-level revoke of UPDATE/DELETE + hash-chain verification); `tamper_attempts`.
- **Caching Strategy:** None (write-only hot path; read via queries).
- **Data Isolation Rule:** Private `audit` schema; modules NEVER write into `audit` tables directly - they publish `audit.event` to the outbox, `MOD-011` consumes and appends.

#### 2. Inbound & Outbound Interfaces

- **Inbound Sync APIs:** `query_audit(actor, filters, page)` (operator, RBAC all-records), `get_access_history(patient_id)` (patient, own record).
- **Inbound Events Subscribed:** `audit.event` from every module (via outbox) - covers consent lifecycle, record access, prescription issuance/rejection, report filing/rejection, settlement, notifications, partner decisions, auth failures.
- **Outbound Events Published:** `audit.tamper_detected` (alerting/telemetry).

#### 3. Core Business Logic & State Machines

- **Log rule:** append-only; any attempt to modify/delete an existing record is rejected and the attempt itself recorded as a tamper event (`FEAT-020` Scenario 2).
- **Retention:** per compliance decision - open `GAP-011` (baseline: retained; expiry carried forward).

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio).
- **Framework:** FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async).
- **Persistence Layer:** PostgreSQL (`audit` schema); SHA-256 hash chaining (prev-hash linkage).

#### 5. Module NFR Allocation

- **Latency SLA:** Event append (async) p95 < 1 s from publish to durable append; audit query p95 < 500 ms.
- **Availability Target:** Best-effort; audit appends share the durability floor (daily backup, `NFR-004`).
- **Per-Module NFRs:** 100% of consent/record-access/prescription/report acts logged (`KPI-006`, `NFR-D01`); tamper attempts detected and recorded.

---

### 3.12 Module: `MOD-012` Doctor Console (facade-only seam)

- **Module ID:** `MOD-012`
- **Primary Scope:** The doctor console seam (`modules/doctor`) - doctor-gated facade + routes for the derived **doctor patients list** (Current/Past groups, consent-scope badges, latest case status), the derived **open-cases list** (case facts plus patient name/age/photo presence), and the per-patient detail and photo reads (section-gated on consent scopes, access-logged, egress-disclosed). A composition facade: it owns no schema and publishes no events; every read resolves over existing module facades, so the Current/Past derivation stays one source of truth (ADR-0019). Introduced by the doctor-console/profiles batch (parent #529). The seam's router also fronts the private doctor profile routes, which `MOD-002` owns and serves - the router is transport, not ownership. That set is `GET /v1/doctor/profile`, `GET|POST|DELETE /v1/doctor/profile/photo`, and the four section writes `PUT /v1/doctor/profile/practice`, `/address`, `/about`, `/notifications` that replaced the retired whole-form `PUT /v1/doctor/profile` (parent #599, #611). Each section write is owned and implemented by `MOD-002`'s facade; the seam adds transport and the doctor-role guard and nothing else.
- **Traceability Link:** `FEAT-002`, `FEAT-003`, `FEAT-004`, `FEAT-005`, `FEAT-008` (care loop anchor), `ADR-0018`, `ADR-0019`, `ADR-0020`, `ADR-0021`, `ADR-0022`, `ACT-002`, `NFR-SEC-006`, parent #529, parent #599
- **Registered deviation (does not override the base rule):** those `schema`/`outbox`/`domain` parts of `coding-standards.md` §2 and ADR-0003 that assume a module owns exactly one of the eleven private schemas do not apply here - `MOD-012` owns no schema because every value it serves is derived over other modules' facades (ADR-0019). This exception is registered here and in ADR-0019 so it is never read as the standard silently being overridden; the standard itself is unchanged.

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** None - the seam owns no SQL schema and no storage. The Current/Past groups are derived on every read from the standing-grant lineage (`MOD-004`), care cases (`MOD-006`), and patient identity profiles (`MOD-001`); no patient-relationship table exists (ADR-0019).
- **Data Isolation Rule:** The seam imports only `facade.py` APIs of `MOD-004`, `MOD-006`, `MOD-001`, and `MOD-003`; it never holds PHI longer than the request, and every doctor-facing read is consent-gated, access-logged, and egress-disclosed.

#### 2. Inbound & Outbound Interfaces

- **Inbound Sync APIs:** `list_doctor_patients(doctor, search?, page?, per_page?)` (derived Current/Past groups with consent-scope badges and latest case status; page size default 25, max 100), `list_doctor_cases(doctor)` (the doctor's open care cases as rows carrying case id, case stage, forced-review flag, created/updated timestamps, patient id, and nullable patient name/age plus a photo-presence flag; closed cases absent, `created_at` ascending, unpaginated and with no query parameters), `get_doctor_patient_detail(doctor, patient_id)` (section-gated read: contact/photo on any live grant, consultation history on `consultations`, health background on `health_background`, deep link to the case workspace - denied sections render locked, never leak), `get_doctor_patient_photo(doctor, patient_id)` (the consent-gated photo stream; 403 without a live grant, 404 when no photo is on file). Doctor-gated to active doctors.
- **Inbound Events Subscribed:** none (read-side facade).
- **Outbound Events Published:** none (all reads; disclosures recorded via the existing consent egress ledger and record access history).

#### 3. Core Business Logic & State Machines

- **Patients list derivation (ADR-0019):** Current = live standing grant to this doctor (any `record scope`) or an open care case; Past = closed care cases only, no live grant. A patient drops from Current the moment the last grant is revoked and no open care case remains; Past persists only while a closed care case exists. The buckets ship on the wire as `current` / `past`.
- **Open-cases derivation (parent #645, #646):** the console's open-cases list is derived at read time over `MOD-006`'s care cases plus the `MOD-001` profile seam - `MOD-006` cannot read the identity schema, so the name/age/photo-presence enrichment happens here rather than in the care module, and is stored nowhere. Closed cases are filtered out, rows are ordered `created_at` ascending, and the read takes no query parameters. It reuses the Patients list's degrade-safe profile resolver: one failed identity read degrades the whole batch to anonymous rows with a PHI-free warning and never fails the list. The existing care-scoped cases read and its patient-facing consumers are untouched - this projection is additive at the doctor namespace.
- **Access-logging rule:** every served row and every served detail/photo read is recorded in the `MOD-003` access history under a surface marker (`doctor_patients_list`, `doctor_cases_list`, `doctor_patient_detail`) - MOD-012 holds no ledger of its own.
- **Egress rule:** every detail read passes `check_consent` per section and writes the egress/access ledger like any consented record read - fail-closed on denial. Served rows on both console lists are egress-disclosed against the authorizing live standing grant, and a row with no live grant is not disclosed at all rather than cited against a consent the patient never granted.

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio).
- **Framework:** FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async); module layout per `coding-standards.md` §2 (facade-only exception - no schema/outbox, see the registered deviation above).
- **Persistence Layer:** none directly; resolves over `consent`, `care`, `iam`, and `health` facades.

#### 5. Module NFR Allocation

- **Latency SLA:** Lists/detail reads p95 < 500 ms (derived under the consent gate).
- **Availability Target:** Best-effort (`NFR-004`).
- **Per-Module NFRs:** 100% of consent-authorized doctor reads egress-logged (`KPI-006`); nothing rendered under a denied scope.

---

### 3.13 Module: profile-media storage adapter (port-only seam)

- **Module ID:** none - an unnamed storage adapter (`modules/profile_media`), deliberately not a `MOD-xxx` because it is a shared technical port rather than a bounded context. It is registered here so the seam is never invisible, and it falls under the same registered exception `MOD-012` carries for a schema-less seam (ADR-0019), extended by ADR-0020 to a port that also owns no domain.
- **Primary Scope:** The private `profile-media` bucket holding profile photos under role-prefixed, AES-256-GCM-encrypted keys (`patient/`, `doctor/`). Backend-only writes; SQL keeps only the object key. Introduced by the doctor-console/profiles batch (parent #529, ADR-0020).
- **Traceability Link:** `FEAT-005`, `MOD-001`, `MOD-002`, `ADR-0020`, `NFR-PERF-003`, `NFR-SEC-006`, parent #529
- **Registered exception (does not override the base rule):** as with `MOD-012`, the `schema`/`outbox`/`domain` parts of `coding-standards.md` §2 and ADR-0003 that assume a module owns exactly one private schema do not apply - the adapter owns no schema, no outbox, and no domain tables. It is object storage, not a bounded context; the standard is unchanged. ADR-0019 registers this exception for the doctor console seam and ADR-0020 extends it here.

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** One private object-storage bucket, `profile-media` - never public, no public-read policies. Object keys are `{prefix}/{subject_id}/{hex32}.enc` (`secrets.token_hex(16)` - 16 random bytes, 32 hex characters); the prefix (`patient` / `doctor`) is validated on every save and read.
- **Data Isolation Rule:** The adapter is injected at the composition root (`app.state.profile_media_store`) and reached only through its port. `MOD-001` and `MOD-002` own the key columns; no module reads another's objects, and the object bytes are never in SQL.

#### 2. Inbound & Outbound Interfaces

- **Inbound Sync APIs:** the `ProfileMediaStore` port - keyword-only `save(*, data, subject_id, prefix=PATIENT_PREFIX, object_key=None) → object_key`, `read(*, object_key)`, `delete(*, object_key)`, `close()`; built by `build_profile_media_store` (explicit kwargs, it reads no settings itself). The remote (Supabase) build is wrapped by `ResilientProfileMediaStore` with bounded timeouts, capped retries, and a shared cooldown circuit breaker; the default `local` build is returned bare.
- **Inbound Events Subscribed:** none.
- **Outbound Events Published:** none (photos ride the adapter, never the bus).

#### 3. Core Business Logic & State Machines

- **Encryption:** AES-256-GCM at rest with a fresh nonce per object, prepended to the ciphertext; a 32-byte key is mandatory in production and dev/test fall back to an ephemeral one.
- **Upload contract (owned by the callers, enforced at the boundary):** JPEG/PNG/WebP only, GIF refused, ≤ 5 MB, validated before any store or database work; replace-on-upload and removal both clear the SQL key and delete the object so nothing is orphaned.

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio).
- **Framework:** httpx-backed Supabase Storage client plus a local-filesystem backend, selected by `PROFILE_MEDIA_BACKEND` - no paid framework (`NFR-001`).
- **Persistence Layer:** object storage only; no SQL of its own.

#### 5. Module NFR Allocation

- **Latency SLA:** photo read/write p95 within the enclosing page budget.
- **Availability Target:** Best-effort (`NFR-004`); a photo never blocks a profile render.
- **Per-Module NFRs:** no public URL is ever returned; every read is decrypted server-side (`NFR-SEC-006`); on the remote (Supabase) backend, transient store failures retry within a bounded budget and then fail loudly rather than silently dropping a photo (`NFR-PERF-003`). The `local` filesystem backend is intentionally unwrapped - a local disk call is neither remote nor flaky - so resilience is opt-in with the remote backend that needs it.

---

### 3.14 Module: `MOD-013` Observability

- **Module ID:** `MOD-013`
- **Primary Scope:** The operator-facing telemetry ledger - AI usage/cost, AI provider health, business rollups, and the alert feed - backed by the Postgres `observability` schema. A sibling of `MOD-011` (Audit): the same one-schema-rule extension of the audit pattern, applied to telemetry rather than an audit trail (ADR-0025). It is **telemetry, not a domain bounded context** - it owns no domain tables and exposes no facade for other modules to call; it consumes existing outbox events into its own schema and serves operator read surfaces plus exactly one write, the alert acknowledgement (#735), which writes only rows this module already owns.
- **Traceability Link:** `plan-phase14-observability.md` §7, §9, `ADR-0025` (module + schema registration), `ADR-0024` (topology), `ADR-0002` (transactional outbox), `ADR-0003` (DB-per-module isolation), `NFR-001`, `NFR-SEC-006`, parent #692

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** Relational - PostgreSQL schema `observability` (the twelfth `MODULE_SCHEMAS` entry), every table added additively on one single-head chain (`v9_0`..`v9_7`).

  Batch 1 (`v9_0`, `v9_1`): `observability_ai_usage_daily` (per date/provider/model/task type counts, success/failure/timeout, low-confidence, tokens, `cost_paise`, avg/p95 `duration_ms`), `observability_ai_cost_budget` (monthly limit vs current spend, alert threshold, billing period), `observability_ai_provider_health` (rolling success rate, p50/p95/p99 latency, breaker state, last error, plus the `timeout_count` and `rate_limit_count` columns `v9_4` adds), `observability_business_daily` (registry-driven `metric_key` / `metric_date` / `value` JSONB rollup), `observability_alert_events` (the operator-visible alert feed), `observability_rollup_runs` (one row per rolled UTC day - UNIQUE on `rollup_date`, so a re-run overwrites its row, `v9_1`), `observability_outbox` (the module's own outbox), and `consumed_events` (the idempotency ledger - the one table in this schema whose name carries no `observability_` prefix, because `bus/outbox_ddl.py` builds it).

  Batch 3 adds ten more tables, all additive on the same chain:

  - `observability_ai_job_spend` (`v9_2`, #723) - one row per AI job, the granular spend source: usage date, job reference, intake reference, a pseudonymous `patient_key`, a NULLABLE pseudonymous `doctor_key`, provider, model, task type, input/output tokens, `cost_paise`, outcome status, `trace_id`, and the sanitised `failure_reason` that `v9_4` adds.
  - `observability_care_attribution_edges` (`v9_2`, #723 table, #724 edge) - the intake-to-doctor edge, UNIQUE on `intake_ref` because an intake has exactly one doctor: a re-pick overwrites the row rather than stacking a second edge.
  - `observability_attribution_daily` (`v9_2`, #723 table, #725 rollup) - the daily per-actor aggregate, recomputed in full each pass, with the nullable `revenue_paise` and `tier_key` dimensions that stay empty until monetization exists.
  - `observability_error_events` (`v9_3`, #726) - the fingerprint-collapsed live error stream: route template, status class, trace id, occurrence count. The live error feed reads it (#730).
  - `observability_http_minute` (`v9_3`, #726 set, #727) - the per-minute per-route HTTP counter behind throughput and error rate.
  - `observability_product_events` (`v9_3`, #726 set, #739) - the product event ledger: funnel, step, outcome, actor key, session key, trace id.
  - `observability_product_daily` (`v9_3`, #726 set, #739) - the funnel rollup.
  - `observability_ai_queue_open` (`v9_5`, #729) - the still-open AI jobs. It is the OPEN set, not a log, so depth is exactly `enqueued - completed - failed` and the age comes from the oldest row still present.
  - `observability_product_actor_daily` (`v9_6`, #742) - the per-actor per-day counts the retention cohorts read.
  - `observability_evaluation_scores` (`v9_7`, #751 and #752) - the technical evaluator scores and the human annotation rows.

- **Caching Strategy:** None - aggregates are read straight from the schema by the operator surfaces; the schema is the system of record that survives vendor retention limits (ADR-0024).
- **Data Isolation Rule:** Private `observability` schema; `observability_*` tables reference only their own schema (no cross-schema foreign keys). Aggregation never crosses schemas - `MOD-013` never queries another module's tables; every input arrives as an outbox event. Where a decision surface needs a field no event payload carries, the resolution is a **narrow read-only exception registered on ADR-0025**, never a cross-schema read bolted on quietly.
- **PHI Rule:** Telemetry only - pseudonymous ids and aggregate counters, never transcript text, patient identity, or raw provider payloads (`NFR-SEC-006`); no PHI in alert payloads.

#### 2. Inbound & Outbound Interfaces

- **Facade:** the operator surfaces below only - no other module calls into `MOD-013`; as telemetry rather than a domain bounded context it exposes no domain facade to its peers. Every surface except one is a read; the single write (`alerts/{alert_id}/acknowledge`) is served to an operator, not to a module, and writes only `observability_alert_events`.
- **Operator HTTP Surfaces (operator-gated):** `GET /v1/operator/observability/*` - `overview` (headline KPIs), `cost` (spend vs budget for the current period), `cost/trend`, `usage` (calls/tokens by provider/task), `quality` (low-confidence/success rate), `latency` (p50/p95/p99 by provider/route), `health` (dependency + outbox health), `providers` (degraded-provider board), `throughput` (requests per minute + error rate), `reliability` (AI-queue depth and oldest-job age, the per-outbox backlog breakdown with the dead-letter total, the RECENT-ACTIVITY actor count and a link out to true concurrency), `alerts` (alert feed, filterable by `open` / `acknowledged` / `resolved`), `product/funnel` (the intake funnel from the composer to an issued e-prescription or a closed case - per-step entered/completed/abandoned/errored/re-recorded counts, the conversion and the median gap between one step and the next, and the success and abandonment rates over one denominator, #740; the walk, the terminal branch and the outcome vocabulary all come from the step registry, and the response carries the denominator and gap conventions because a step reached without passing its predecessor reports a conversion above `1` rather than being clamped, while the patient-to-doctor handoff into `consult_complete` reports `gap_basis: unavailable` because the two steps share no key the ledger stores), `product/active-users` (daily, weekly and monthly active users with the stickiness ratio between them, plus the window's total requests, requests per active user and a daily throughput trend, #741; the three counts are distinct actor SETS over their own rolling windows ending today rather than multiples of the daily figure, every figure is computed in Postgres because the free metrics tier's fourteen-day retention makes a monthly count structurally impossible in the vendor, the actor set is the registry's qualifying clinical steps - `register_product_step` refuses an authentication, session or logout event so no login can ever be counted - and the response carries the window, source, stickiness and per-user conventions because each is a ratio or a denominator a reader cannot re-derive from the numbers), `product/retention-cohorts` (the seven- and thirty-day share of each ARRIVAL day that came back, one row per cohort date with its size, #742; a cohort is the actors whose first recorded qualifying clinical action falls on that date, derived at read time from the daily per-actor product aggregate `observability_product_actor_daily` rather than stored - a stored rate would be a second source of truth that disagrees after any recompute - so a thirty-day question joins that aggregate to itself and never scans the raw `observability_product_events` ledger, which is read once a night by the rollup and by nothing else. The step-grain `observability_product_daily` cannot answer it, because its `actor_count` is a distinct count and distinctness does not survive being stored; the only way back is to SUM, and summing double-counts exactly the people who got furthest. `days` counts cohort dates and never truncates either horizon, and a cohort too young to have reached a horizon reports `null` rather than zero, because a horizon nobody has lived through is not a horizon nobody came back to), `deeplinks` (parameterised Grafana/Sentry/Langfuse link SETS - a dashboard with its relative range and template variables, an Explore pane for one trace, a Sentry query pre-filtered to this service and error type, Langfuse views filtered by model/task plus per-actor and per-session views; an unconfigured vendor is absent from the response, and every link carries the platform's own stored trace id, #736). Plus the ONE write, `POST /v1/operator/observability/alerts/{alert_id}/acknowledge` (#735), which fills the row's own `acked_by` / `acked_at`. Flat `require_operator`; the admin/non-admin tier split is deferred to Batch 2 (plan §9.1).
- **Inbound Events Subscribed:** the existing `§4.2` registry, via each producer's outbox - `ai_job.queued`, `ai_job.completed`, `ai_job.failed`, `case.*`, `partner.*`, `consent.*`, `record.accessed`, `audit.*` (ADR-0025 D3). `MOD-013` defines no event names of its own; the new names this wave adds are published by `MOD-005` and their `MOD-013` subscriptions land with the consumer that needs them - `intake.doctor_assigned` (B4d #720) with the care-attribution edge (#724), `intake.composer_opened` (B4e #721) with the product event ledger that becomes the intake funnel (#739; read the payload caveats on its `§4.2` row before deriving any conversion rate), `ai_job.queued` (B5 #729) with the queue-depth/age table that `ai_job.completed`/`ai_job.failed` close - depth and the age of the oldest still-open job are derived from those three events precisely because `intake_ai_jobs` is out of reach (ADR-0003). #739 added the remaining four funnel steps - `intake.captured`, `pre_summary.ready`, `prescription.draft_created`, `prescription.approved` and `intake.retry_requested` (the `re_recorded` outcome) - so all eight are registered steps rather than eight hand-written subscriptions. T3.5 (#752) adds the two doctor review OUTCOMES to the same registry-driven seats - `prescription.approved` (which already had a funnel-step seat, so the annotation effect rides it) and `prescription.rejected` (a new seat) - writing one `source = 'human'` row per outcome into `observability_evaluation_scores`: the annotation queue is those rows, fed by events rather than by a read of MOD-006's tables, carrying the outcome classification and the delivery's trace id and never the producer's free-text `reason` (`prescription.reviewed` is deliberately not subscribed: it announces a saved edit, carries no outcome, and is not terminal). #780 adds `ai_egress.prompt_injection_detected`, the advisory pre-egress screen finding: it lands as one `prompt_injection` security signal under an empty subject key because the payload names no actor and carries categories plus a bounded score only, never the transcript or a matched substring.
- **Outbound Events Published:** none - `MOD-013` is a terminal consumer; it aggregates and serves reads (the alert feed lands in-schema, it is not a published event).

#### 3. Core Business Logic & State Machines

- **Event-driven aggregation:** the consumer accumulates counts, cost, and status as events arrive, and the nightly rollup (`plan-phase14-observability.md` §8) recomputes percentile-based aggregates into `observability_ai_usage_daily` and refreshes `observability_ai_provider_health`.
- **Idempotency rule:** the consumer records `event_id` in `consumed_events` before applying effects, so a replayed delivery is a no-op - the same `consumed_events` pattern every module uses (ADR-0002).
- **Alert rule:** breached thresholds (AI budget meter > 80%, provider health drop, audit tamper, outbox backlog, breaker open, dead-letter row, queue age, cost outlier, high error rate, rate-limited provider, latency objective breach) write `observability_alert_events`, the operator-visible feed; delivery rides free channels (Sentry/Grafana) while the feed is the durable record, and no PHI enters a payload (`plan-phase14-observability.md` §11). **Queue age is evaluated on the age of the oldest still-open job, never on depth (#729): depth is the lagging figure and a queue holding one wedged job never reaches a depth threshold, so an alert sized on depth cannot see a stall at all.** **Cost outlier is relative, never an absolute rupee cap (#733): one actor's day against that SAME actor's own trailing seven-day average, because a legitimately heavy patient and a caller looping one request are the same amount of money and only the actor's own history separates them; the absolute cap's job is the budget meter above, and this one's job is the shape of a single actor's spend. The alert carries both figures and names the actor by its pseudonymous key.** **The three reliability kinds measure documented objectives, and the latency one measures a SYMPTOM (#734):** `error_rate_high` is the platform's own 5xx share of `observability_http_minute` against the `< 1%` objective in `error-handling-observability.md` §5.1, over the whole platform rather than per route because the objective is stated over all requests, and silent below a request floor so a quiet night carrying three requests cannot read as a 33% outage; `provider_rate_limited` names the quota refusals the degraded-provider board already counts, because a throttle is answered by slowing down rather than by reading a success rate; `latency_objective_breach` compares the AI call END TO END (provider included) against §5.1's `p95 <= 30 s`, and deliberately NOT an internal function's p95 - `validate_token` at 100 ms or `check_consent` at 50 ms would page on causes no user experiences; the figure compared is the one the provider board already shows as `p95_duration_ms`, so alert and board cannot disagree about the same provider. True request concurrency is deliberately absent from this list: it is a live signal in the tracing backend, which the reliability read links to rather than approximating in Postgres (#717 decision 17).
- **Auto-resolve policy (as data, not as a conditional):** every kind above describes a STANDING condition and closes itself once a later pass re-evaluates it and the condition has cleared, so the operator's open list stays honest - with ONE exception, `provider_health_drop`, which is a transition with no steady state and therefore NEVER auto-resolves, so a degraded provider does not quietly leave the board the moment it recovers (#717 decision 20). The split is two disjoint sets in `domain/rollup.py` (`RESOLVABLE_ALERT_KINDS` / `NON_RESOLVABLE_ALERT_KINDS`) read by one predicate, and a test asserts they are disjoint and together cover every rollup kind - so "tidying up" the deny-list fails a test rather than shipping.
- **Acknowledgement, and why it is not "the alert went away":** an operator acknowledges through one write, `POST /v1/operator/observability/alerts/{alert_id}/acknowledge` (#735, the module's only write), which fills the `acked_by` / `acked_at` columns the row has carried since the first observability migration and moves `status` to `acknowledged` - the third of the three statuses, and therefore a filter of its own on the alert feed. The acknowledgement changes who owns the response, never whether the condition still holds, so **the nightly rollup reads STANDING alerts (`open` OR `acknowledged`), not just `open`**: acknowledging takes a row off the operator's open list, and a rollup that only saw `open` would then raise a SECOND alert for the same still-breached `(kind, scope)` and would never close the acknowledged row once the condition cleared - acknowledging would make the feed less honest, not more. The write is guarded on the row still being `open`, so the FIRST acknowledgement stands and a second caller cannot overwrite the original operator or timestamp; the guarded UPDATE, not a read-then-write, is what makes that true under two operators at once. Acknowledging a `resolved` alert is refused rather than honoured, because moving it back would re-open a problem a later pass had already established as cleared.

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio).
- **Framework:** FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async); module layout per `coding-standards.md` §2.
- **Persistence Layer:** PostgreSQL (`observability` schema); the registry-driven `observability_business_daily` rollup lets later phases add metrics without schema churn.

#### 5. Module NFR Allocation

- **Latency SLA:** operator read APIs p95 < 500 ms (flat aggregates read from the schema).
- **Availability Target:** Best-effort (`NFR-004`); an observability outage never blocks a domain path - telemetry is downstream of the bus.
- **Per-Module NFRs:** no PHI in telemetry (`NFR-SEC-006`); replay-safe consumer via `consumed_events` (ADR-0002); zero cross-schema reads (`ADR-0003`, ADR-0025).

---

### 3.15 Module: `MOD-014` Operations & Configuration (ops)

- **Module ID:** `MOD-014`
- **Primary Scope:** The platform's operational configuration module - effective settings read with source precedence (database override → environment → default), allowlisted settings writes with versioned history and audit, feature flags with runtime/restart-required typing, notification routing configuration, and the operator-facing settings surface. A configuration module (not a domain bounded context): it owns the private `ops` schema, publishes `audit.event` to its outbox, and exposes no domain facade for other modules to call.
- **Traceability Link:** `plan-phase14-observability.md` §10, §13; `ADR-0025` pattern; `ADR-0030` (alert kinds); parent #761; tickets #764, #771, #772, #773, #774

#### 1. Data Ownership & Storage Isolation

- **Storage Type:** Relational - PostgreSQL schema `ops` (the thirteenth `MODULE_SCHEMAS` entry), additive migrations on a single-head chain (`v9_9__init_ops`).
  - `ops_settings` - key-value overrides with version, updated_by, timestamps
  - `ops_setting_history` - append-only history of setting changes (key, value, version, changed_by, changed_at)
  - `ops_feature_flags` - flag_key, enabled, flag_kind (runtime | restart_required), description, version, updated_by, timestamps
  - `ops_feature_flag_history` - append-only history of flag changes (flag_key, enabled, flag_kind, version, changed_by, changed_at)
  - `ops_outbox` - transactional outbox (ADR-0002)
  - `ops_consumed_events` - idempotency ledger (ADR-0002)
- **Caching Strategy:** In-process TTL cache (`OpsSettingsCache`) for effective settings reads (default 30 s); invalidated on write.
- **Data Isolation Rule:** Private `ops` schema; no cross-schema foreign keys; `MOD-014` never queries another module's tables. Settings resolution uses only environment config (`Settings`) and its own database overrides. The module publishes `audit.event` to its outbox for writes; no other module calls into `MOD-014`.

#### 2. Inbound & Outbound Interfaces

- **Facade:** operator-gated HTTP surfaces only - no other module calls into `MOD-014`. Every surface except reads is admin-gated.
- **Operator HTTP Surfaces:**
  - `GET /v1/operator/settings/effective` (admin) - all effective settings with source, editable, restart_required
  - `GET /v1/operator/settings/history` (admin) - append-only setting history
  - `GET /v1/operator/feature-flags` (operator) - all feature flags with kind and editable status
  - `GET /v1/operator/feature-flags/{flag_key}` (operator) - single flag
  - `GET /v1/operator/feature-flags/history` (operator) - append-only flag history
  - `PUT /v1/operator/feature-flags/{flag_key}` (admin) - write runtime flag with validation, history, audit
  - `PUT /v1/operator/settings` (admin) - write allowlisted setting with validation, history, audit
- **Inbound Events Subscribed:** none - configuration module is not event-driven.
- **Outbound Events Published:** `audit.event` (generic) - on setting write and feature flag write, carries action, key, old/new values, version, updated_by.

#### 3. Core Business Logic & State Machines

- **Effective settings resolution:** precedence = database override → environment → default. Read-only/sensitive keys (secrets, boot-time gates, provider credentials) are never returned raw; value is `null` with source/editable/restart_required metadata.
- **Allowlisted writes:** only keys in `ALL_EDITABLE_KEYS` (AI operational knobs + notification routing/channel settings) may be written. Validation mirrors boot-time config so a database override can never carry a value the process would have refused from the environment.
- **Feature flag types:** `runtime` (editable at runtime) vs `restart_required` (read-only with explanation; requires service restart). Only runtime flags are editable.
- **History and audit:** every write appends to the corresponding history table and emits `audit.event` in the same transaction. Version increments monotonically.
- **Idempotent writes:** admin writes are idempotent via the gateway's idempotency key middleware (`run_idempotent`).

#### 4. High-Level Tech Stack & Framework Constraints

- **Language/Runtime:** Python 3.11+ (asyncio).
- **Framework:** FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async); module layout per `coding-standards.md` §2.
- **Persistence Layer:** PostgreSQL (`ops` schema); no cross-schema reads.

#### 5. Module NFR Allocation

- **Latency SLA:** effective settings read p95 < 100 ms (cached); admin writes p95 < 200 ms.
- **Availability Target:** Best-effort (`NFR-004`); settings are configuration, not a domain path.
- **Per-Module NFRs:** zero PHI (`NFR-SEC-006`); no cross-schema reads (`ADR-0003`); all writes audited (`KPI-006`); secrets never returned raw.

---

## 4. Inter-Module Communication & Event Bus Protocol

**Protocol model.** Sync = module facade (in-process typed async calls through the FastAPI container, Pydantic schemas) exposed behind the gateway for external callers. Async = PostgreSQL **transactional outbox** per module → async dispatcher → idempotent subscribers. At-least-once delivery; consumers dedupe on `event_id`. No direct cross-schema SQL anywhere.

### 4.1 Synchronous Communication Matrix

> **Initiating Module column convention.** Most callers are internal modules (`MOD-xxx`). Rows starting with an actor label + `(channel)` denote an external actor (patient, doctor, operator) acting through the frontend channel; the target module is the owning module. This convention was established by the `Operator / Patient channel` row and extended by PHASE-8.1.

| Initiating Module          | Target Module                   | Protocol                       | Data Schema                                                                                                                             | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Traceability                                                |
| :------------------------- | :------------------------------ | :----------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------- |
| API Gateway / Edge         | `MOD-001` (IAM)                 | Internal HTTP / in-process     | JWT claims + scope                                                                                                                      | Token validation & RBAC scope resolution on every request                                                                                                                                                                                                                                                                                                                                                                                                                     | `NFR-SEC-002/003`, `FEAT-001`                               |
| `MOD-003` (LHR)            | `MOD-004` (Consent)             | Internal API                   | ConsentRequest / GrantDTO                                                                                                               | `check_consent(patient, scope, counterparty)` before any record share; plus the first-save auto-grant of `health_background` to every live-care-loop doctor, written in the same transaction as the snapshot and cache-invalidated only after the commit (`ADR-0018`)                                                                                                                                                                                                         | `FEAT-002`, `NFR-SEC-006`, `ADR-0018`                       |
| `MOD-006` (Care)           | `MOD-005` (Intake)              | Internal API                   | PreSummary DTO                                                                                                                          | `get_finalized_pre_summary` - gate handshake on **finalized** summary                                                                                                                                                                                                                                                                                                                                                                                                         | `FEAT-008`                                                  |
| `MOD-006` (Care)           | `MOD-005` (Intake)              | Internal API                   | DraftDTO                                                                                                                                | `request_rx_draft` - AI drafting-assistant seam (drafting cap: two AI drafts per case)                                                                                                                                                                                                                                                                                                                                                                                        | `FEAT-009`                                                  |
| `MOD-006` (Care)           | `MOD-003` (LHR)                 | Internal API                   | RecordEntry[]                                                                                                                           | `read_consented_history` for rx drafting context (consent-gated)                                                                                                                                                                                                                                                                                                                                                                                                              | `FEAT-009`                                                  |
| `MOD-006` (Care)           | `MOD-001` (IAM)                 | Internal API                   | Actor DTO                                                                                                                               | Resolve doctor identity & verify active partner role                                                                                                                                                                                                                                                                                                                                                                                                                          | `FEAT-009`, `NFR-SEC-003`                                   |
| `MOD-008` (Fulfillment)    | `MOD-006` (Care)                | Internal API                   | RxDTO (items, patient)                                                                                                                  | `get_approved_prescription(doctor, rx_id)` - doctor-scoped routing source of truth (Phase 10 caller)                                                                                                                                                                                                                                                                                                                                                                          | `FEAT-012`                                                  |
| `MOD-008` (Fulfillment)    | `MOD-001` (IAM)                 | Internal API                   | Actor DTO                                                                                                                               | Resolve chemist identity & verify active role                                                                                                                                                                                                                                                                                                                                                                                                                                 | `FEAT-012`, `NFR-SEC-003`                                   |
| `MOD-007` (Diagnostics)    | `MOD-001` (IAM)                 | Internal API                   | Actor DTO                                                                                                                               | Resolve lab identity & verify active role                                                                                                                                                                                                                                                                                                                                                                                                                                     | `FEAT-010`, `NFR-SEC-003`                                   |
| `MOD-007` (Diagnostics)    | `MOD-003` (LHR)                 | Internal API                   | PatientDTO                                                                                                                              | Resolve consented patient for order→patient binding                                                                                                                                                                                                                                                                                                                                                                                                                           | `FEAT-011`                                                  |
| `MOD-009` (Settlement)     | `MOD-006`/`MOD-007` (Care/Diag) | Internal API                   | OrderDTO                                                                                                                                | `get_order_context(order_ref)` for settlement amount/reference                                                                                                                                                                                                                                                                                                                                                                                                                | `FEAT-016`                                                  |
| `MOD-010` (Notify)         | `MOD-001` (IAM)                 | Internal API                   | ContactDTO                                                                                                                              | `resolve_contact` - phone + language for template send                                                                                                                                                                                                                                                                                                                                                                                                                        | `FEAT-019`                                                  |
| `MOD-010` (Notify)         | `MOD-006` (Care)                | Internal API                   | RxScheduleDTO                                                                                                                           | `get_rx_schedule` - dosage reminder scheduling                                                                                                                                                                                                                                                                                                                                                                                                                                | `FEAT-019`                                                  |
| `MOD-010` (Notify)         | `MOD-003` (LHR)                 | Internal API                   | FollowUpPlanDTO                                                                                                                         | `get_follow_up_plan` - re-test nudge scheduling                                                                                                                                                                                                                                                                                                                                                                                                                               | `FEAT-018`                                                  |
| `MOD-005` (Intake)         | `MOD-001` (IAM)                 | Internal API                   | PatientDTO                                                                                                                              | Resolve patient identity for intake attribution                                                                                                                                                                                                                                                                                                                                                                                                                               | `FEAT-006`                                                  |
| `MOD-002` (Partner)        | `MOD-001` (IAM)                 | Internal API                   | CredentialAccountDTO                                                                                                                    | `create_credential_account` / activate role on gated activation                                                                                                                                                                                                                                                                                                                                                                                                               | `FEAT-014/015`                                              |
| `MOD-012` (Doctor Console) | `MOD-004` (Consent)             | Internal API                   | ConsentDecision                                                                                                                         | `check_consent` per detail section + standing-grant lineage reverse lookup (Current/Past derivation)                                                                                                                                                                                                                                                                                                                                                                          | `FEAT-002`, `FEAT-008`                                      |
| `MOD-012` (Doctor Console) | `MOD-006` (Care)                | Internal API                   | CaseDTO[]                                                                                                                               | Care cases for Current/Past grouping and latest-case-status badges, and the doctor's open-cases list (`list_doctor_cases`, parent #645) - filtered to open stages and enriched at this seam with identity, because `MOD-006` cannot read the `iam` schema                                                                                                                                                                                                                     | `FEAT-008`, parent #645                                     |
| `MOD-012` (Doctor Console) | `MOD-001` (IAM)                 | Internal API                   | PatientProfileDTO / PhotoContent                                                                                                        | Patient identity enrichment (name/age) for the Patients rows, the per-patient contact block, and the open-cases rows, plus the consent-gated photo stream via the profile seam; the console holds no media bytes of its own (review-queue style)                                                                                                                                                                                                                              | `FEAT-005`, `FEAT-008`, `ADR-0020`, parent #645             |
| `MOD-012` (Doctor Console) | `MOD-003` (LHR)                 | Internal API                   | record access ledger entry / consented history DTO / health background view / case workspace link                                       | `log_doctor_patient_view` - MOD-012 owns no ledger/outbox, so every served Patients row, every served open-cases row, and every served detail/photo read is recorded in the `health` record access history + `record.accessed` envelope under a surface marker (`doctor_patients_list`, `doctor_cases_list`, `doctor_patient_detail`); the consented section reads resolve over the same health facade (§3.12)                                                                | `FEAT-002`, `FEAT-003`, `ADR-0018`, `ADR-0019`, parent #645 |
| `MOD-001` (IAM)            | profile-media store             | Internal port (async adapter)  | `ProfileMediaStore.save/read/delete`                                                                                                    | Own profile photo write/stream/remove - service-role object writes, AES-256-GCM at rest, only the object key in SQL (`photo_ref` on `iam_patient_profiles`, `ADR-0020`)                                                                                                                                                                                                                                                                                                       | `FEAT-005`, `NFR-PERF-003`                                  |
| `MOD-002` (Partner)        | profile-media store             | Internal port (async adapter)  | `ProfileMediaStore.save/read/delete`                                                                                                    | Doctor profile photo write/stream/remove under the `doctor` key prefix - same store, only the key in SQL (`photo_ref` on `partner_profiles`, `ADR-0020`)                                                                                                                                                                                                                                                                                                                      | `FEAT-005`, `NFR-PERF-003`                                  |
| Operator / Patient channel | `MOD-011` (Audit)               | Gateway → Internal API         | AuditQuery                                                                                                                              | `query_audit` (operator) / `get_access_history` (patient)                                                                                                                                                                                                                                                                                                                                                                                                                     | `FEAT-003`, `FEAT-020`                                      |
| `Operator` (channel)       | `MOD-013` (Observability)       | Gateway → Internal API         | `ObservabilityView`                                                                                                                     | Operator Observability read APIs (`overview`, `cost`, `cost/trend`, `usage`, `quality`, `latency`, `health`, `providers`, `throughput`, `reliability`, `alerts`, `errors`, `business`, `deeplinks`, `product/funnel`, `product/active-users`, `product/retention-cohorts`) over the `observability` aggregates, plus the one write `alerts/{alert_id}/acknowledge`; flat `require_operator`, read-only apart from that acknowledgement - no other module calls into `MOD-013` | `FEAT-015`, `NFR-001`, `ADR-0025`                           |
| `Patient` (channel)        | `MOD-004` (Consent)             | Internal API                   | PickDTO                                                                                                                                 | Doctor pick + three-scope standing grant (`consultations`, `prescriptions`, `health_background`) atomically with the assignment (assigned-partner scoping)                                                                                                                                                                                                                                                                                                                    | `FEAT-002`, `NFR-SEC-006`                                   |
| `Patient` (channel)        | `MOD-003` (LHR)                 | Internal API                   | HealthBackgroundDTO / metrics DTO                                                                                                       | Patient-authored health background snapshot + height/weight series (owner-only) via the health facade `/v1/me/health-background*` (first save carries the acknowledgment)                                                                                                                                                                                                                                                                                                     | `FEAT-002`, `ADR-0018`                                      |
| `Patient` (channel)        | `MOD-001` (IAM)                 | Internal API                   | profile photo key                                                                                                                       | Own profile photo upload/stream/remove via `/v1/me/photo`, storing only the `photo_ref` in the `profile-media` store (`ADR-0020`, `PATIENT_PREFIX`)                                                                                                                                                                                                                                                                                                                           | `FEAT-005`, `ADR-0020`                                      |
| `Doctor` (channel)         | `MOD-005` (Intake)              | Internal API                   | ReviewQueueDTO                                                                                                                          | Doctor review-queue read (assigned pre-summaries, low-confidence first)                                                                                                                                                                                                                                                                                                                                                                                                       | `FEAT-007`                                                  |
| `Doctor` (channel)         | `MOD-005` (Intake)              | Internal API                   | PreSummaryDetailDTO                                                                                                                     | Doctor full pre-summary read (structured summary, symptoms, confidence, review state)                                                                                                                                                                                                                                                                                                                                                                                         | `FEAT-007`                                                  |
| `Doctor` (channel)         | `MOD-006` (Care)                | Internal API                   | WorkingPrescriptionDTO                                                                                                                  | Working prescription read (current in-progress rx revision for a case)                                                                                                                                                                                                                                                                                                                                                                                                        | `FEAT-009`                                                  |
| `Doctor` (channel)         | `MOD-002` (Partner)             | Internal API                   | PartnerProfileDTO                                                                                                                       | Consultation fee on directory and provider-profile projections, plus the private partner profile projection (photo, practice details, experience, languages, about, consulting days + hours, notification prefs) - `availability` is gone, superseded by the two structured fields in #610 and unwritten since #611 retired the whole-form write                                                                                                                              | `FEAT-004`, `FEAT-005`                                      |
| `Doctor` (channel)         | `MOD-002` (Partner)             | Internal API                   | Section write payloads (practice / address / about / notifications)                                                                     | The four section writes that replaced the retired whole-form write (#611), each answering with the profile the doctor's next GET would serve. The practice and address writes carry the derived position onto `partner_directory_index` through the one shared refresh (#607), so a save moves what directory search filters on in the same transaction (`ADR-0021`, `ADR-0022`)                                                                                              | `FEAT-005`, `ADR-0021`, `ADR-0022`                          |
| `Patient` (channel)        | `MOD-002` (Partner)             | Internal API                   | DirectorySearchView / ProviderProfileView                                                                                               | Unauthenticated public directory search and public provider profile read, both resolved over `[Active]` partners with valid credentials so a card's tick is truthful by construction (`ADR-0011`)                                                                                                                                                                                                                                                                             | `FEAT-004`, `FEAT-005`, `ADR-0011`                          |
| `Doctor` (channel)         | `MOD-012` (Doctor Console)      | Internal API                   | PatientsListDTO / CasesListDTO / PatientDetailDTO / PhotoContent                                                                        | Doctor Patients list (derived Current/Past, consent-scope badges, latest case status), the doctor's open-cases list (case stage, forced-review flag, timestamps, patient name/age/photo presence; closed cases absent, `created_at` ascending), the section-gated patient detail read, and the consent-gated patient photo stream (fail-closed 403 without a live grant, 404 when no photo is on file)                                                                        | `FEAT-005`, `FEAT-008`, `ADR-0019`, parent #645             |
| `MOD-001` (IAM)            | `EXT-001` (SMS/OTP)             | Outbound REST                  | OTP payload (JSON)                                                                                                                      | Deliver verification OTP                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `FEAT-001`, `NFR-002`                                       |
| `MOD-005` (Intake)         | `EXT-002` (LLM/AI)              | Outbound REST (≤ 30 s)         | transcribe/structure/draft (JSON + multipart media): decrypted clip + declared context only, never name/phone/full record (NFR-SEC-006) | Pre-summary & rx drafting                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `FEAT-006/007/009`, `NFR-001`                               |
| `MOD-010` (Notify)         | `EXT-003` (WhatsApp)            | Outbound REST + signed webhook | Template payload / delivery status                                                                                                      | Template notifications; delivery callbacks                                                                                                                                                                                                                                                                                                                                                                                                                                    | `FEAT-019`, `NFR-SEC-005`                                   |
| `MOD-009` (Settlement)     | `EXT-004` (UPI GW)              | Outbound REST + HMAC webhook   | Initiate / status JSON                                                                                                                  | Facilitated-payment exception path                                                                                                                                                                                                                                                                                                                                                                                                                                            | `FEAT-016`, `NFR-SEC-005`                                   |
| `Operator` (channel)       | `MOD-014` (Ops)                 | Gateway → Internal API         | `EffectiveSettingsResponse` / `FeatureFlagsReadResponse` / `SettingsHistoryResponse` / `FeatureFlagHistoryResponse`                     | Operator settings surfaces: effective settings with source/allowlist, feature flags with runtime/restart-required typing, append-only history for both; admin writes for settings and runtime flags                                                                                                                                                                                                                                                                           | `FEAT-015`, `NFR-001`, `ADR-0030`, #771, #773, #774         |

### 4.2 Asynchronous Event Registry

| Event Name                                     | Publishing Module           | Subscribing Modules                                                                                                                 | Payload Format | Delivery Guarantee         |
| :--------------------------------------------- | :-------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- | :------------- | :------------------------- |
| `patient.registered`                           | `MOD-001` (IAM)             | `MOD-003` (create record shell), `MOD-004` (init consent profile), `MOD-011`                                                        | JSON           | At-least-once (idempotent) |
| `patient.verified`                             | `MOD-001` (IAM)             | `MOD-011`, `MOD-010` (in-app welcome)                                                                                               | JSON           | At-least-once              |
| `patient.auth_failed`                          | `MOD-001` (IAM)             | `MOD-011`                                                                                                                           | JSON           | At-least-once              |
| `otp.sent`                                     | `MOD-001` (IAM)             | `MOD-011`                                                                                                                           | JSON           | At-least-once              |
| `otp.failed`                                   | `MOD-001` (IAM)             | `MOD-011`                                                                                                                           | JSON           | At-least-once              |
| `consent.requested`                            | `MOD-004` (Consent)         | `MOD-003`, `MOD-011`, `MOD-013`                                                                                                     | JSON           | At-least-once              |
| `consent.granted`                              | `MOD-004` (Consent)         | `MOD-003` (update share scope), `MOD-011`, `MOD-013`                                                                                | JSON           | At-least-once              |
| `consent.revoked`                              | `MOD-004` (Consent)         | `MOD-003` (stop sharing), `MOD-011`, `MOD-013`                                                                                      | JSON           | At-least-once              |
| `intake.started`                               | `MOD-005` (Intake)          | `MOD-005` (self: telemetry log + count)                                                                                             | JSON           | At-least-once              |
| `intake.captured`                              | `MOD-005` (Intake)          | `MOD-005` (self: AI pipeline), `MOD-011`, `MOD-013`                                                                                 | JSON           | At-least-once              |
| `intake.retry_requested`                       | `MOD-005` (Intake)          | `MOD-005` (self: re-record flow), `MOD-011`, `MOD-013`                                                                              | JSON           | At-least-once              |
| `intake.doctor_assigned`                       | `MOD-005` (Intake)          | `MOD-013` (care-attribution edge - per-doctor cost attribution, B4d #720)                                                           | JSON           | At-least-once              |
| `intake.composer_opened`                       | `MOD-005` (Intake)          | `MOD-013` (product event ledger - the funnel's first step, B4e #721; see the payload caveat below)                                  | JSON           | At-least-once              |
| `pre_summary.ready`                            | `MOD-005` (Intake)          | `MOD-006` (care-case birth - patient identity on payload), `MOD-010` (in-app notify), `MOD-011`, `MOD-013`                          | JSON           | At-least-once              |
| `pre_summary.low_confidence`                   | `MOD-005` (Intake)          | `MOD-006` (record-and-surface `forced_review` flag), `MOD-011`                                                                      | JSON           | At-least-once              |
| `ai_job.queued`                                | `MOD-005` (Intake)          | `MOD-013` (queue depth + oldest-job age - the enqueue side, B5 #729)                                                                | JSON           | At-least-once              |
| `ai_job.completed`                             | `MOD-005` (Intake)          | `MOD-005` (self: pre-summary publish), `MOD-011`, `MOD-013`                                                                         | JSON           | At-least-once              |
| `ai_job.failed`                                | `MOD-005` (Intake)          | `MOD-011` (degrade path logged), `MOD-013`                                                                                          | JSON           | At-least-once              |
| `ai_egress.recorded`                           | `MOD-005` (Intake)          | `MOD-011` (audit trail), `MOD-004` (consent log)                                                                                    | JSON           | At-least-once              |
| `ai_egress.prompt_injection_detected`          | `MOD-005` (Intake)          | `MOD-013` (security signals - categories and score only, no content, #780)                                                          | JSON           | At-least-once              |
| `case.consult_complete`                        | `MOD-006` (Care)            | `MOD-010` (notify patient), `MOD-011`, `MOD-013`                                                                                    | JSON           | At-least-once              |
| `case.closed`                                  | `MOD-006` (Care)            | `MOD-010`, `MOD-011`, `MOD-013`                                                                                                     | JSON           | At-least-once              |
| `prescription.approved`                        | `MOD-006` (Care)            | `MOD-008` (route to chemist), `MOD-010` (dosage schedule), `MOD-011`, `MOD-013` (funnel step + annotation-queue outcome, T3.5 #752) | JSON           | At-least-once              |
| `prescription.rejected`                        | `MOD-006` (Care)            | `MOD-011`, `MOD-013` (annotation queue - the review outcome, T3.5 #752)                                                             | JSON           | At-least-once              |
| `prescription.reviewed`                        | `MOD-006` (Care)            | `MOD-011`                                                                                                                           | JSON           | At-least-once              |
| `prescription.draft_created`                   | `MOD-006` (Care)            | `MOD-011`, `MOD-013`                                                                                                                | JSON           | At-least-once              |
| `prescription.issued`                          | `MOD-006` (Care)            | `MOD-003` (attach issued artifact to record), `MOD-011`                                                                             | JSON           | At-least-once              |
| `prescription.routed`                          | `MOD-008` (Fulfillment)     | `MOD-010`, `MOD-011`                                                                                                                | JSON           | At-least-once              |
| `order.preparing`                              | `MOD-008` (Fulfillment)     | `MOD-010`, `MOD-011`                                                                                                                | JSON           | At-least-once              |
| `order.out_for_delivery`                       | `MOD-008` (Fulfillment)     | `MOD-010`, `MOD-011`                                                                                                                | JSON           | At-least-once              |
| `order.delivered`                              | `MOD-008` (Fulfillment)     | `MOD-003` (attach to record), `MOD-010`, `MOD-011`                                                                                  | JSON           | At-least-once              |
| `out_of_stock.notified`                        | `MOD-008` (Fulfillment)     | `MOD-010`, `MOD-011`                                                                                                                | JSON           | At-least-once              |
| `patient_choice.partial` / `.cancel`           | `MOD-008` (Fulfillment)     | `MOD-010`, `MOD-011`                                                                                                                | JSON           | At-least-once              |
| `delivery.failure`                             | `MOD-008` (Fulfillment)     | `MOD-010`, `MOD-011`                                                                                                                | JSON           | At-least-once              |
| `retry_path.selected`                          | `MOD-008` (Fulfillment)     | `MOD-010`, `MOD-011`                                                                                                                | JSON           | At-least-once              |
| `diagnostic.order_booked`                      | `MOD-007` (Diagnostics)     | `MOD-003` (attach to record), `MOD-010`, `MOD-011`                                                                                  | JSON           | At-least-once              |
| `sample.collected`                             | `MOD-007` (Diagnostics)     | `MOD-011`                                                                                                                           | JSON           | At-least-once              |
| `report.filed`                                 | `MOD-007` (Diagnostics)     | `MOD-003` (file into record), `MOD-006` (case-context, Phase 9), `MOD-010` (notify), `MOD-011`                                      | JSON           | At-least-once              |
| `report.rejected_mismatch`                     | `MOD-007` (Diagnostics)     | `MOD-010` (notify re-upload), `MOD-011`                                                                                             | JSON           | At-least-once              |
| `settlement.recorded`                          | `MOD-009` (Settlement)      | `MOD-011`, `MOD-003` (attach to record)                                                                                             | JSON           | At-least-once              |
| `platform_payment.initiated`                   | `MOD-009` (Settlement)      | `MOD-011`                                                                                                                           | JSON           | At-least-once              |
| `payment.webhook_received`                     | `MOD-009` (Settlement)      | `MOD-011` (reconcile + audit)                                                                                                       | JSON           | At-least-once              |
| `order.cancelled`                              | `MOD-009` (Settlement)      | `MOD-010`, `MOD-011`                                                                                                                | JSON           | At-least-once              |
| `refund.partner_direct`                        | `MOD-009` (Settlement)      | `MOD-011`                                                                                                                           | JSON           | At-least-once              |
| `metric.logged`                                | `MOD-003` (LHR)             | `MOD-011`, `MOD-003` (self: follow-up eval)                                                                                         | JSON           | At-least-once              |
| `metric_out_of_range`                          | `MOD-003` (LHR)             | `MOD-011`                                                                                                                           | JSON           | At-least-once              |
| `follow_up.due`                                | `MOD-003` (LHR) / Scheduler | `MOD-010` (send re-test nudge), `MOD-011`                                                                                           | JSON           | At-least-once              |
| `notification.sent` / `.delivered` / `.failed` | `MOD-010` (Notify)          | `MOD-011`                                                                                                                           | JSON           | At-least-once              |
| `partner.registered`                           | `MOD-002` (Partner)         | `MOD-011`, `MOD-013`                                                                                                                | JSON           | At-least-once              |
| `operator.invited`                             | `MOD-001` (IAM)             | `MOD-011`                                                                                                                           | JSON           | At-least-once              |
| `operator.mfa_failed`                          | `MOD-001` (IAM)             | `MOD-013` (security signals)                                                                                                        | JSON           | At-least-once              |
| `partner.verification_started`                 | `MOD-002` (Partner)         | `MOD-011`, `MOD-013`                                                                                                                | JSON           | At-least-once              |
| `partner.credential_reviewed`                  | `MOD-002` (Partner)         | `MOD-011`, `MOD-013`                                                                                                                | JSON           | At-least-once              |
| `partner.activated`                            | `MOD-002` (Partner)         | `MOD-001` (activate role), `MOD-010` (notify partner), `MOD-011`, `MOD-013`                                                         | JSON           | At-least-once              |
| `partner.rejected`                             | `MOD-002` (Partner)         | `MOD-001` (deny role), `MOD-010`, `MOD-011`, `MOD-013`                                                                              | JSON           | At-least-once              |
| `credential.invalidated`                       | `MOD-002` (Partner)         | `MOD-011`, (self: deindex directory)                                                                                                | JSON           | At-least-once              |
| `directory.search`                             | `MOD-002` (Partner)         | analytics (telemetry; no regulated-act subscriber)                                                                                  | JSON           | At-least-once              |
| `partner.selected`                             | `MOD-002` (Partner)         | `MOD-013` (telemetry rollup; no regulated-act subscriber)                                                                           | JSON           | At-least-once              |
| `audit.event` (generic)                        | All modules                 | `MOD-011` (append to hash chain), `MOD-013`                                                                                         | JSON           | At-least-once              |
| `record.accessed`                              | `MOD-003` (LHR)             | `MOD-011`, `MOD-013`                                                                                                                | JSON           | At-least-once              |
| `record.denied`                                | `MOD-003` (LHR)             | `MOD-011`                                                                                                                           | JSON           | At-least-once              |
| `audit.tamper_detected`                        | `MOD-011` (trigger)         | `MOD-013` (alert feed; delivery deferred)                                                                                           | JSON           | At-least-once              |
| `webhook_signature_failure`                    | (deferred)                  | `MOD-013` (security signals - deferred, #781)                                                                                       | JSON           | At-least-once              |
| `audit.event` (from `MOD-014`)                 | `MOD-014` (Ops)             | `MOD-011` (append to hash chain), `MOD-013`                                                                                         | JSON           | At-least-once              |

> `intake.captured` carries `patient_id` (int), `mode` (`voice` | `text`), and `duration_s` (float | None) alongside `intake_id`; `duration_s` is the audio duration in seconds for voice intake, None for text (T06 #370).

> `intake.retry_requested` carries a PHI-free `reason` string (e.g. `unusable_audio`) alongside `intake_id` and `record_attempt` (T06 #370).

> `intake.doctor_assigned` carries `intake_id`, `patient_id` and `doctor_id`, and is written by `pick_doctor` in the SAME transaction as the `assigned_partner_id` assignment (B4d #720). It is the care-attribution edge: doctor attribution rides this EVENT, never a join to the partner/care tables, which `ADR-0003` forbids - so a consumer learns the intake-to-doctor pairing only because the event said so. `doctor_id` is the `MOD-002` partner-directory record id of the doctor (the same reference the assignment column and the pick's consent counterparty carry), not a partner entry of arbitrary type. `partner.selected` cannot serve this purpose: it is the anonymous directory-pick analytics event emitted from an unauthenticated public route, with no patient and no intake. Identity references only, no clinical content; exactly one pick publishes it per intake, and a pick that rolls back publishes none.

> `intake.composer_opened` carries `patient_id` (int), `session_key` (str) and `trace_id` (str), and is written by `record_composer_opened` in its OWN transaction - no intake row exists yet, so there is deliberately no `intake_id`, and no audio, transcript or typed text ever rides it (B4e #721). **Two caveats a consumer must design around, because the ledger is the first thing built on this event:** (1) `session_key` is currently the platform's trace-context session scope, which is the request - there is no client session identity yet, so `session_key` equals `trace_id` and is unique per row, meaning it cannot by itself group two steps of one journey or measure the gap between them. #739 and #740 must derive step-to-step gaps from the ledger's own `occurred_at` timestamps (and any future stable session key becomes a drop-in replacement in the same column). (2) Nothing in the payload can collapse a repeat arrival for the same patient - the browser fires on every composer mount, so a reload, a back-navigation or a voice-to-text switch legitimately produces two events - so any conversion rate must be folded over the actor plus a time window rather than counted raw. The event is fired once per composer mount by both `/patient/intake/text` and `/patient/intake/voice`, fire-and-forget, with failures swallowed: an analytics ping must never surface to a patient, so a 429 or a gateway error drops the row silently rather than blocking the capture that follows.

> `ai_job.queued` carries `ai_job_id`, `intake_id`, `task_type` (the pipeline leg, which is also the QUEUE name), `patient_id` and the `trace_id` join key, and is written by `insert_ai_job` in the SAME transaction as the `intake_ai_jobs` row (B5 #729). It carries NO `doctor_id`, unlike its two closures: at enqueue time no leg knows the doctor (the drafting doctor lives in the `care` schema, which `MOD-005` cannot read - `ADR-0003`), so a nullable field would be null at every producer and read by nobody; per-doctor attribution rides `intake.doctor_assigned` (#720). It is the ENQUEUE side: `ai_job.completed` / `ai_job.failed` say what became of work that has already finished, so with only those two there is nothing to subtract them from - queue depth would have no enqueue term and a wedged job would be invisible until it was gone. MOD-013 derives depth as `enqueued - completed - failed` and the age of the oldest still-open job from this event plus its two closures, and deliberately does NOT read `intake_ai_jobs`, which `ADR-0003` forbids. **The enqueue instant is not a payload field**: it is the envelope's `occurred_at`, which the outbox writer stamps on the same row, so the age figure is measured from the clock the delivery carries rather than from a second value the producer supplied and could disagree with. Identity references only, no clinical content.

> `ai_job.completed` and `ai_job.failed` carry the MOD-013 metering facts (B4a #702: provider, model, tokens, priced `cost_paise`, duration, the derived `low_confidence`/`timeout` flags) **and**, since B4c (#719), the identity references per-patient and per-doctor cost attribution reads: `patient_id`, a nullable `doctor_id` and the `trace_id` join key. All are resolved producer-locally at the intake publish sites - the three metered legs publish them, `transcribe` and `structure` from the pipeline and `draft` from the prescription-drafting seam since B4 (#722) metered that leg too, so `draft` is a real task type in the cost aggregates rather than a declared-but-never-produced value. `doctor_id` stays null on all three legs, because the drafting doctor lives in the `care` schema, which `MOD-005` cannot read (`ADR-0003`) - per-doctor attribution rides `intake.doctor_assigned` (#720) instead; `trace_id` is the ambient context id the outbox writer already stamps. Only identity references travel - no clinical content - per the observability no-PHI rule; MOD-013's mirrors accept the widened shape. Since B5 (#729) both also CLOSE the job's `observability_ai_queue_open` row, which is what makes depth exactly `enqueued - completed - failed`.

> **The product event ledger and the funnel-step registry (#739).** `MOD-013` subscribes to EIGHT events as funnel steps and records each as one `observability.observability_product_events` row - timestamp, pseudonymous actor key, session key, trace id, funnel, step, outcome and duration: `intake.composer_opened` (`composer_opened`), `intake.captured` (`intake_captured`), `pre_summary.ready` (`pre_summary_ready`), `case.consult_complete` (`consult_complete`), `prescription.draft_created` (`prescription_drafted`), `prescription.approved` (`prescription_approved`), `case.closed` (`case_closed`) and `intake.retry_requested` (`re_recorded`). The step names are REGISTRY entries (`modules/observability/domain/product.py`), matching the metric-registry pattern: adding one is a `register_product_step` call and no table changes, and the ledger, the handler seat and the nightly daily rollup are all driven from that one list. Each step declares the outcomes it may hold, drawn from the closed vocabulary `completed | abandoned | errored | re_recorded`, so a degraded fallback is scored `errored` rather than as a quiet drop-off (#717 decision 24) and a re-record is its own outcome rather than a failure of the original (decision 25). `event_id` is UNIQUE and the write is `ON CONFLICT DO NOTHING`, so a redelivery changes nothing; and `run_handler` writes the `consumed_events` row first, which is why an event that is BOTH a business count and a funnel step (`case.consult_complete`, `case.closed`) must run both effects from ONE handler seat - the ledger is keyed by `event_id` alone, so a second seat would be told it is a replay and would skip its own effect forever. **The trace id is NOT NULL on every row** (#717 decision 41), and only `intake.composer_opened` publishes one today: for a step whose producer carries none, `MOD-013` records a key derived deterministically from the delivered `event_id` - stable on every replay, joinable to that delivery, and NOT a tracing-backend identifier. When a producer starts publishing a trace the published value replaces it with no schema change and no read-side branch. A step-to-step gap is measured from the ledger's own `occurred_at`, never from `session_key`, per the `intake.composer_opened` caveat above.

> `otp.failed` carries a `reason`: `lockout` when the brute-force lockout triggers (MOD-001, ADR-0004) or `delivery` when an SMS send has exhausted every retry and the code never reached the phone (MOD-001, PHASE-2 REM T5 #81).

> `operator.mfa_failed` carries `identity_id` and `reason` - `failure` for a wrong operator TOTP code, `lockout` for the failure that crosses the configured threshold - plus `lockout_until` on the trip. The failure counter commits in its own transaction because the failed login issues no session and rolls back; the event commits with it. It never carries the TOTP code, its secret, or the phone. MOD-013 counts every delivery as `operator_mfa_failure` and the trip as `operator_mfa_lockout` (PHASE-14B T17 #778).

> `patient.auth_failed` carries a `reason`; the shared failure-reason vocabulary includes `access_denied`, emitted when an authenticated caller is refused on a protected route (403, insufficient scope or missing role) so the denial is auditable, and written to the iam outbox in its own transaction. Anonymous denials (401) carry no identity to attribute and stay log-only - no outbox write (MOD-001, PHASE-2 REM T7 #87).

> Partner phone verification in partner login (FEAT-014, ADR-0016) is silent and registers no new event name: the dedicated `POST /v1/auth/partner/*` routes reuse `otp.sent` for issuance and define nothing new - there is deliberately no `partner.verified`.

> `prescription.issued` carries the frozen issued snapshot (ADR-0017): `items` (array of `{name, dose, frequency, duration}`, each nullable except `name`) and `attributed_doctor_name` (`str | None` - the `e-prescription`'s attributed doctor display name, resolved at issue time via the care module's partner seam, `None` when the resolver is missing or the partner unresolvable). MOD-003's tolerant consumer mirror copies both verbatim into the record entry payload when present, so the patient timeline is self-contained; a pre-enrichment envelope still stores the lean `{prescription_id, status}` and degrades honestly. `chemist_name` is a reserved render-if-present key for Phase 10 `order.delivered` (MOD-008) - MOD-003 never writes it today.

> **PHASE-8.1 seams publish no new events.** The six backend deltas (patient pick, review-queue read, pre-summary read, low-confidence one-action finalize, working-prescription read, consultation fee) are all sync facade seams or internal state-machine transitions; they do not add rows to the async event registry.

> `record.accessed` gains three new values for its pre-existing caller-supplied `scope` field (the field itself is not new - PHASE-4 T7 #241 made it caller-supplied so the consent gate can fail closed against it): `doctor_patients_list` for a row served from the doctor console Patients list, `doctor_patient_detail` for a section served from the patient detail or photo surface, and `doctor_cases_list` for a row served from the doctor's open-cases list (parent #645, #646). The marker names the console **surface**, not a record scope, so revoking the underlying consent never rewinds the historical "viewed where" signal (ADR-0019, batch #529).

> **The doctor-console/profiles batch (parent #529) adds no new events either.** The `modules/doctor` console seam (`MOD-012`) is a read-side facade (ADR-0019), profile photos ride the storage adapter rather than the bus (ADR-0020), and the `health_background` scope rides the existing `consent.granted`/`consent.revoked` lifecycle - the first-save acknowledgment simply records a normal `health_background` grant (ADR-0018). The batch's disclosure discipline rides two pre-existing rows: `consent.granted` (the auto-grant) and `record.accessed` (the access-history entries MOD-012 causes `MOD-003` to write under the `doctor_patients_list` / `doctor_cases_list` / `doctor_patient_detail` surface markers). Only the sync matrix (§4.1) gains rows. The later open-cases projection (parent #645, #646) likewise adds no event: it is the same `record.accessed` envelope under one more surface marker, plus the existing consent egress ledger.

---

## 5. System-Wide End-to-End Traceability Matrix

> **Reading key.** Each row claims one (feature-part → integration → module → storage) triple 1:1. Features that span bounded contexts legitimately appear as multiple rows with a scoped label. Items in §3.2 of the PRD / blackbox (§3.2) that are explicitly deferred or `[FUTURE]` are **not claimed** by any module and listed at the end.

| PRD Feature ID                                                                                                   | External Integration / Actor ID (Mod 5) | Internal Module ID (Mod 6)                                | Database / Storage Entity                                                                                                                                                                                                     | Status                                 |
| :--------------------------------------------------------------------------------------------------------------- | :-------------------------------------- | :-------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------- |
| `FEAT-001` (registration & identity)                                                                             | `ACT-001`, `EXT-001` (SMS/OTP)          | `MOD-001` (IAM)                                           | `iam` - identities, otp_challenges, sessions                                                                                                                                                                                  | Aligned                                |
| `FEAT-002` (consent lifecycle)                                                                                   | `ACT-001`                               | `MOD-004` (Consent)                                       | `consent` - consents, consent_events, egress_log                                                                                                                                                                              | Aligned                                |
| `FEAT-002` (longitudinal record)                                                                                 | `ACT-001`                               | `MOD-003` (LHR)                                           | `health` - patient_records, record_entries                                                                                                                                                                                    | Aligned                                |
| `FEAT-003` (own record & access view)                                                                            | `ACT-001`, `ACT-005`                    | `MOD-003` (LHR) + `MOD-011` (Audit)                       | `health` - record_access_history; `audit` - audit_events                                                                                                                                                                      | Aligned                                |
| `FEAT-004` (directory & search)                                                                                  | `ACT-001`                               | `MOD-002` (Partner/Directory)                             | `partner` - directory_index                                                                                                                                                                                                   | Aligned                                |
| `FEAT-005` (profiles & credentials)                                                                              | `ACT-001`, `ACT-002/003/004`            | `MOD-002` (Partner/Directory)                             | `partner` - partner_profiles, partner_credentials                                                                                                                                                                             | Aligned                                |
| `FEAT-006` (symptom intake)                                                                                      | `ACT-001`                               | `MOD-005` (Intake & AI)                                   | `intake` - intakes, media_refs                                                                                                                                                                                                | Aligned                                |
| `FEAT-007` (AI pre-summary)                                                                                      | `ACT-001`, `EXT-002` (LLM)              | `MOD-005` (Intake & AI)                                   | `intake` - pre_summaries, ai_jobs                                                                                                                                                                                             | Aligned                                |
| `FEAT-008` (consult handshake)                                                                                   | `ACT-002`                               | `MOD-006` (Care & Rx)                                     | `care` - cases                                                                                                                                                                                                                | Aligned                                |
| `FEAT-009` (e-prescription)                                                                                      | `ACT-002`, `EXT-002` (LLM draft)        | `MOD-006` (Care & Rx) + `MOD-005` (draft)                 | `care` - prescriptions, rx_items, rx_approvals                                                                                                                                                                                | Aligned                                |
| `FEAT-010` (diagnostics booking)                                                                                 | `ACT-001`, `ACT-003`                    | `MOD-007` (Diagnostics)                                   | `diagnostics` - diagnostic_orders, sample_pickups                                                                                                                                                                             | Aligned                                |
| `FEAT-011` (report filing & match)                                                                               | `ACT-001`, `ACT-003`                    | `MOD-007` (Diagnostics)                                   | `diagnostics` - lab_reports, report_uploads, upload_matches                                                                                                                                                                   | Aligned                                |
| `FEAT-012` (fulfilment routing)                                                                                  | `ACT-004`                               | `MOD-008` (Fulfillment)                                   | `fulfillment` - fulfillment_orders, fulfillment_events                                                                                                                                                                        | Aligned                                |
| `FEAT-013` (out-of-stock / delivery failure)                                                                     | `ACT-001`, `ACT-004`                    | `MOD-008` (Fulfillment)                                   | `fulfillment` - out_of_stock_items, patient_choices                                                                                                                                                                           | Aligned                                |
| `FEAT-014` (open registration & gated activation)                                                                | `ACT-002/003/004`                       | `MOD-002` (Partner) + `MOD-001` (accounts)                | `partner` - partner_verifications; `iam` - role_grants                                                                                                                                                                        | Aligned                                |
| `FEAT-015` (operator console)                                                                                    | `ACT-005`                               | `MOD-002` (Partner) + `MOD-011` (Audit)                   | `partner` - partner_verifications; `audit` - audit_events                                                                                                                                                                     | Aligned                                |
| `FEAT-015` (operator console - Observability tab)                                                                | `ACT-005` (operator)                    | `MOD-013` (Observability)                                 | `observability` - observability_ai_usage_daily, observability_ai_cost_budget, observability_ai_provider_health, observability_business_daily, observability_alert_events                                                      | Aligned                                |
| `FEAT-016` (settlement & payments)                                                                               | `ACT-001/003/004`, `EXT-004` (UPI GW)   | `MOD-009` (Settlement) + `MOD-011` (Audit)                | `settlement` - settlements, payment_intents, webhook_events                                                                                                                                                                   | Aligned                                |
| `FEAT-017` (cancellations & refunds)                                                                             | `ACT-001`                               | `MOD-009` (Settlement)                                    | `settlement` - cancellations, refund_records, cancellation_policies                                                                                                                                                           | Aligned                                |
| `FEAT-018` (chronic metric logging & follow-ups)                                                                 | `ACT-001`                               | `MOD-003` (LHR) + `MOD-010` (Notify)                      | `health` - chronic_metrics, follow_up_plans; `notify` - notification_schedules                                                                                                                                                | Aligned                                |
| `FEAT-019` (WhatsApp notifications)                                                                              | `ACT-001`, `EXT-003` (WhatsApp)         | `MOD-010` (Notify)                                        | `notify` - notifications, delivery_logs                                                                                                                                                                                       | Aligned                                |
| `FEAT-020` (audit trail & consent lifecycle)                                                                     | `ACT-005`                               | `MOD-011` (Audit) + `MOD-004` (Consent)                   | `audit` - audit_events, tamper_attempts; `consent` - consent_events                                                                                                                                                           | Aligned                                |
| `PHASE-8.1` (doctor console + pick-a-doctor)                                                                     | `ACT-001` (patient), `ACT-002` (doctor) | `MOD-002` + `MOD-004` + `MOD-005` + `MOD-006`             | `partner` - partner_profiles; `consent` - consents; `intake` - pre_summaries; `care` - care_cases, care_prescriptions                                                                                                         | Aligned                                |
| `PHASE-8.1` (patient profile persistence)                                                                        | `ACT-001` (patient)                     | `MOD-001` (IAM)                                           | `iam` - patient_profiles                                                                                                                                                                                                      | Aligned                                |
| doctor-console/profiles batch (#529, Patients list)                                                              | `ACT-002` (doctor)                      | `MOD-012` + `MOD-004` + `MOD-006` + `MOD-001` + `MOD-003` | derived over `consent` - consents; `care` - care_cases; `iam` - patient_profiles; `health` - record_access_history (no patient-relationship table, ADR-0019)                                                                  | Delivered (#539-#541)                  |
| doctor-console/profiles batch (#529, profile media)                                                              | `ACT-001` (patient), `ACT-002` (doctor) | `MOD-001`, `MOD-002`, profile-media adapter               | object storage - private `profile-media` bucket (`patient/`, `doctor/` prefixes, encrypted, ADR-0020); keys only in `iam` - `iam_patient_profiles.photo_ref` and `partner` - `partner_profiles.photo_ref`                     | Delivered (#532, #533, #542, #543)     |
| doctor-console/profiles batch (#529, health background)                                                          | `ACT-001` (patient), `ACT-002` (doctor) | `MOD-003`, `MOD-004`, `MOD-012`                           | `health` - health_background_snapshots, health_background_metrics (patient-authored, MOD-003); surfaced to a doctor through the `health_background` consent scope (ADR-0018)                                                  | Delivered (#531, #534, #535, #549)     |
| doctor-console/profiles batch (#599, profile redesign)                                                           | `ACT-001` (patient), `ACT-002` (doctor) | `MOD-002`, `MOD-012`                                      | `partner` - partner_pin_centroids, partner_directory_index (geo point derived on section saves, ADR-0021/0022); four section write routes via `MOD-002` facade; transport-only on `MOD-012` router                            | Delivered (#600-#622)                  |
| `PHASE-14A` (observability & monitoring platform)                                                                | `ACT-005` (operator), `EXT-005..007`    | `MOD-013` (Observability)                                 | `observability` - observability_ai_usage_daily, observability_ai_cost_budget, observability_ai_provider_health, observability_business_daily, observability_alert_events, consumed_events                                     | Aligned                                |
| `PHASE-14A` Batch 3 (event identity & attribution foundation, producer side, #717; extends `FEAT-007`/`NFR-001`) | `ACT-005` (operator)                    | `MOD-005` (Intake & AI)                                   | `intake` - ai_jobs (the widened `ai_job.*` payload)                                                                                                                                                                           | Delivered (#718-#722, #729)            |
| `PHASE-14A` Batch 3 (event identity & attribution foundation, consumer side, #717; extends `FEAT-007`/`NFR-001`) | `ACT-005` (operator)                    | `MOD-013` (Observability)                                 | `observability` - observability_ai_job_spend, observability_care_attribution_edges, observability_attribution_daily                                                                                                           | Delivered (#718-#725)                  |
| `PHASE-14A` Batch 3 (reliability lens & live errors, #717; extends `NFR-003`)                                    | `ACT-005` (operator)                    | `MOD-013` (Observability)                                 | `observability` - observability_error_events, observability_http_minute, observability_ai_queue_open                                                                                                                          | Delivered (#726-#730, #734-#736, #738) |
| `PHASE-14A` Batch 3 (business lens, #717; extends `FEAT-007`/`NFR-001`)                                          | `ACT-005` (operator)                    | `MOD-013` (Observability)                                 | `observability` - observability_ai_job_spend, observability_attribution_daily                                                                                                                                                 | Delivered (#731-#733, #737)            |
| `PHASE-14A` Batch 3 (product lens, #717; extends `FEAT-015`)                                                     | `ACT-005` (operator)                    | `MOD-013` (Observability)                                 | `observability` - observability_product_events, observability_product_daily, observability_product_actor_daily                                                                                                                | Delivered (#739-#743)                  |
| `PHASE-14A` Batch 3 (operator console IA, #717; extends `FEAT-015`)                                              | `ACT-005` (operator)                    | - (frontend navigation configuration, no module)          | none - derived over the existing operator surfaces; the Settings destination is a placeholder shell, not a settings surface                                                                                                   | Delivered (#744-#747)                  |
| `PHASE-14A` Batch 3 (vendor assets & evaluations, #717; extends `FEAT-007`)                                      | `EXT-005/006/007`                       | `MOD-013` (Observability)                                 | `observability` - observability_evaluation_scores                                                                                                                                                                             | Delivered (#748-#753)                  |
| `PHASE-14B` Batch 2 (operator tiers, ops config, security monitoring, evals, alert routing)                      | `ACT-005` (operator)                    | `MOD-014` (Ops) + `MOD-013` (Observability)               | `ops` - ops_settings, ops_setting_history, ops_feature_flags, ops_feature_flag_history; `observability` - alert kinds + security signals extended (CSP, auth/lockout, consent/rate-limit, webhook deferral, prompt injection) | In progress                            |
| `NFR-001` (cost floor)                                                                                           | all `EXT-001..004`                      | all modules (budget meters)                               | `intake` - ai_jobs; cost telemetry                                                                                                                                                                                            | Aligned                                |
| `NFR-001` (cost floor - observability budget)                                                                    | all `EXT-001..004`                      | `MOD-013` (Observability)                                 | `observability` - observability_ai_usage_daily, observability_ai_cost_budget                                                                                                                                                  | Aligned                                |
| `NFR-002` (security & privacy)                                                                                   | `ACT-001..005`                          | `MOD-001`, `MOD-003`, `MOD-004`, `MOD-011`                | `iam`, `health`, `consent`, `audit`                                                                                                                                                                                           | Aligned                                |
| `NFR-003` (performance)                                                                                          | -                                       | Gateway + all modules (latency budgets)                   | -                                                                                                                                                                                                                             | Aligned                                |
| `NFR-004` (availability & durability)                                                                            | -                                       | `MOD-003` + shared infra (backups)                        | `health` + all schemas (RPO ≤ 24 h)                                                                                                                                                                                           | Aligned                                |
| `NFR-D01` (auditability)                                                                                         | -                                       | `MOD-011` (Audit)                                         | `audit`                                                                                                                                                                                                                       | Aligned                                |
| `NFR-D02` (data governance)                                                                                      | -                                       | `MOD-004` (Consent) + `MOD-011` (Audit)                   | `consent`, `audit`                                                                                                                                                                                                            | Aligned                                |
| `REQ-026` (lab baseline parsing)                                                                                 | -                                       | - (deferred; `FEAT-011` is filing-only)                   | -                                                                                                                                                                                                                             | Carried forward / Not claimed          |
| `REQ-038` (ABHA)                                                                                                 | -                                       | - (`[FUTURE]`)                                            | -                                                                                                                                                                                                                             | Out of scope / Not claimed             |
| `REQ-039` (monetization)                                                                                         | -                                       | - (`[FUTURE]`)                                            | -                                                                                                                                                                                                                             | Out of scope / Not claimed             |
| `REQ-040` (native / WhatsApp-first channels)                                                                     | -                                       | - (`[FUTURE]`)                                            | -                                                                                                                                                                                                                             | Out of scope / Not claimed             |

---

## 6. Verification Checklist

- [x] **Every `FEAT-001`–`FEAT-020` claimed** by a module (or explicitly carried forward in §5).
- [x] **Every `EXT-001`–`EXT-004` connected** to a module that honours its contract (`MOD-001`↔SMS, `MOD-005`↔LLM, `MOD-010`↔WhatsApp, `MOD-009`↔UPI), with signature verification where inbound (`NFR-SEC-005`).
- [x] **Every `ACT-001`–`ACT-005` connects** through a channel → gateway → module with RBAC scope (`NFR-SEC-003`).
- [x] **Every module spec block complete** (5-point block, §3.1–§3.13 - the last two being the registered schema-less seams, `MOD-012` and the profile-media adapter).
- [x] **End-to-end matrix 1:1** features → integrations → modules → storage (§5).
- [x] **No cross-module direct DB access** - all inter-module flow is facade API (sync) or outbox events (async); DB-per-module schema isolation (§1, §3).

---

_Next stage: `project-roadmap-division` plans sequential implementation phases from this module decomposition + the PRD._




