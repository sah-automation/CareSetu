# CareSetu architecture: modular monolith, event seams and production topology

CareSetu is a healthcare platform which can work for any set of locations. This document explains how the deployed FastAPI backend, Next.js frontend and PostgreSQL database fit together, why the module boundaries exist, and how the Cloud Run deployment is configured for cost and scale. It complements the authoritative [internal modules spec](../architecture/internal-modules.md) and [system context](../architecture/system-context.md).

## Actors and responsibilities

| Actor    | Responsibility on the platform                                                                                                                        |
| :------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Patient  | Registers with phone OTP, gives scoped consent, captures symptoms by voice or text, reviews the AI pre-summary, reads the record and orders care      |
| Doctor   | Verified partner who completes the consult on-platform, reviews low-confidence drafts, approves e-prescriptions and sees a consent-gated patient list |
| Lab      | Accepts an order, uploads a report matched to order and patient                                                                                       |
| Chemist  | Receives an approved prescription, fulfils it and reports stock or delivery failure                                                                   |
| Operator | MFA-bound trusted user who verifies credentials, moderates, audits and runs the observability console                                                 |

Regulated acts stay with licensed partners. The platform is a facilitator and never holds inventory or patient funds.

## Deployment topology

```mermaid
flowchart LR
    Browser[Browser or PWA] --> Vercel[Vercel, Next.js 16]
    Vercel -->|NEXT_PUBLIC_API_BASE_URL| CR[Google Cloud Run, caresetu-backend, asia-south1]
    CR --> Supabase[(Supabase PostgreSQL, 13 schemas)]
    CR --> Storage[(Supabase encrypted object storage)]
    CR --> GH[GitHub Actions: CI gate, migrate, seed, canary, promote]
    CR --> Vendors[Grafana Cloud, Sentry, Langfuse]
```

The deployed URLs are [caresetu-frontend.vercel.app](https://caresetu-frontend.vercel.app) and [caresetu-backend-918323887354.asia-south1.run.app/health](https://caresetu-backend-918323887354.asia-south1.run.app/health).

Because Vercel and Cloud Run are different sites, the browser applies cross-site cookie rules. The frontend writes a secret-free `caresetu_authed` presence hint and the backend owns the httpOnly `caresetu_session` JWT cookie. That split-origin contract is documented in [ADR-0007](../adr/0007-split-origin-deployment-session-invariants.md) and was hardened after three production incidents. Localhost is same-origin and deliberately does not model these rules.

## Module map

The backend has 15 module packages. Thirteen own a private Postgres schema. Two are schema-less seams.

| Module                | Schema or seam       | Owns                                                                       |
| :-------------------- | :------------------- | :------------------------------------------------------------------------- |
| MOD-001 iam           | `iam`                | Identities, OTP challenges, sessions, role grants, profiles and MFA        |
| MOD-002 partner       | `partner`            | Partner lifecycle, credentials, directory entries and profiles             |
| MOD-003 health        | `health`             | Longitudinal record, chronic metrics, health background and access history |
| MOD-004 consent       | `consent`            | Standing grants, versions, lineage and egress authorization                |
| MOD-005 intake        | `intake`             | Symptom capture, AI job orchestration and pre-summary state machine        |
| MOD-006 care          | `care`               | Care cases, consult milestone, prescription revisions and approvals        |
| MOD-007 diagnostics   | `diagnostics`        | Lab orders and report filing                                               |
| MOD-008 fulfillment   | `fulfillment`        | Medicine routing and delivery outcomes                                     |
| MOD-009 settlement    | `settlement`         | Point-of-service payment outcomes, no fund holding                         |
| MOD-010 notify        | `notify`             | Notification routing and delivery adapters                                 |
| MOD-011 audit         | `audit`              | Append-only, hash-chained audit events                                     |
| MOD-012 doctor        | facade-only seam     | Doctor console composition over consent, care, iam and health              |
| MOD-013 observability | `observability`      | Cost, quality, latency, error, product and alert aggregates                |
| MOD-014 ops           | `ops`                | Effective settings, allowlisted writes, feature flags and routing config   |
| profile_media         | storage adapter seam | Private AES-256-GCM object storage with keys only in SQL                   |

No module imports another module's domain code, queries another module's tables, or declares a cross-schema foreign key. The dispatcher and migration harness are the only cross-schema readers, and only of plumbing tables. CI enforces this with `npm run check:boundaries` and `npm run migration-check`.

## The two legal cross-module seams

### Synchronous: public facade

A module exposes one `facade.py`. Callers depend on the facade, never on an internal module path or table. This is how the doctor console composes consent checks, care cases and health data without owning any of them.

### Asynchronous: transactional outbox

```mermaid
sequenceDiagram
    participant A as Owning module
    participant DB as Its own outbox table
    participant D as Dispatcher
    participant S as Subscriber module
    A->>DB: state change plus outbox row in one transaction
    D->>DB: claim pending rows as inflight
    D->>S: fan out with traceparent
    S->>S: record event_id in consumed_events ledger
    S->>D: success, replay of same event_id is a no-op
    D->>DB: delete outbox row after full fan-out
```

Delivery is at least once. Subscribers deduplicate on `event_id`. Failed claims back off exponentially and are dead-lettered after exhaustion. The dispatcher polls each outbox, discovers modules from a list rather than hardcoding them, and runs as one poll loop. In the deployed Cloud Run service it runs in-process through a FastAPI lifespan task, so there is exactly one worker across the deployment. See [ADR-0002](../adr/0002-transactional-outbox-as-async-seam.md) and [ADR-0003](../adr/0003-db-per-module-isolation.md).

## Where the system of record lives

| Concern                                    | System of record                                                         |
| :----------------------------------------- | :----------------------------------------------------------------------- |
| Identity and roles                         | `iam` schema                                                             |
| What a patient shares                      | `consent` schema, checked before every egress                            |
| Clinical record                            | `health` schema                                                          |
| Who saw what                               | `audit` and `health.record_access_history`, with consent egress receipts |
| Cost, latency, quality, funnels and alerts | `observability` Postgres schema                                          |
| Rendered pages and browser crashes         | The client and Sentry RUM                                                |

Vendors are read-throughs, not stores. A vendor's retention window therefore never deletes a decision the platform may need later.

## Scaling and deployment posture

The runtime is a single FastAPI deployable on Cloud Run with declarative, config-driven capacity. The current production values come from [deploy.yml](../../.github/workflows/deploy.yml):

| Knob            | Live value                     | Meaning                                                                    |
| :-------------- | :----------------------------- | :------------------------------------------------------------------------- |
| Region          | `asia-south1`                  | Co-located with the India audience and database region                     |
| Min instances   | 0                              | Scales to zero when idle, so no idle spend                                 |
| Max instances   | 1                              | Single primary writer today, raised through deploy config as traffic grows |
| CPU and memory  | 1 vCPU, 512 MiB                | Declaratively adjustable per service                                       |
| Uvicorn workers | 1                              | One dispatcher loop, no duplicate outbox claims                            |
| Dispatcher mode | `inprocess`                    | One poll loop inside the web service                                       |
| AI jobs         | synchronous in request for now | Async queue flags exist and are config-gated                               |

The important property is that capacity is an infrastructure declaration, not a code change. Raising `max-instances`, adding CPU, or switching the dispatcher to a standalone worker is done in deploy configuration. Domain code does not change because the module seams already support re-cutting.

Deployment safety is explicit. CI runs first as a reusable gate. The workflow migrates and seeds Supabase, deploys a candidate Cloud Run revision, asserts its env and secret bindings, runs a canary job for the profile-media path, promotes traffic only after the canary passes, then asserts the serving revision and runs a live verification. The work is codified in [deployment standards](../standards/deployment-standards.md). Consistency and read routing follow the hybrid CP and AP policy in [ADR-0036](../adr/0036-cap-policy-hybrid-cp-ap.md): all writes and safety-critical reads stay on the primary, and only an explicit allowlist can reach a replica.

## Clinical safety gates worth noting

- Transcription quality is measured as WER or CER, with a 0.20 well-formed floor.
- Structuring confidence is compared with a 0.70 threshold; missing confidence is treated as low, never as good.
- `low_confidence` is a gate, not a fourth lifecycle state. The only states are Draft, Reviewed and Final.
- A low-confidence pre-summary cannot feed `rx_draft` or `consult` until a timestamped, attributed doctor review is recorded.
- AI draft generation is capped at two rejected drafts per care case. Manual authoring is never capped, so an AI outage cannot strand a visit.
- Approval freezes the doctor's working revision and requires a verification declaration. The raw AI draft is never approvable.

These are enforced in the intake and care domain machines, not left to UI convention.
