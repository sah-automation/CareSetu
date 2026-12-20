# CareSetu observability architecture: PHI-free telemetry, system of record and symptom alerts

CareSetu treats observability as a product capability. This document describes the production telemetry topology, the controls that keep protected health information out of vendor systems, the service level objectives, and the alerting model. It expands the root [README](../../README.md) and the formal decisions in [ADR-0024](../adr/0024-observability-topology-and-free-tier-vendors.md), [ADR-0025](../adr/0025-observability-module-and-schema-registration.md), [ADR-0026](../adr/0026-opentelemetry-adoption.md), [ADR-0029](../adr/0029-console-and-grafana-split-and-the-cardinality-firewall.md) and [ADR-0030](../adr/0030-service-level-objectives-and-symptom-alerting.md).

## Topology

```mermaid
flowchart LR
    App[FastAPI plus Next.js] --> SDK[OTel SDK, structlog, Sentry SDK]
    SDK --> Collector[OTel collector with cardinality firewall]
    Collector --> Mimir[Grafana Cloud Mimir metrics]
    Collector --> Tempo[Grafana Cloud Tempo traces]
    Collector --> Loki[Grafana Cloud Loki logs]
    SDK --> Sentry[Sentry errors, RUM, feedback and source maps]
    SDK --> Langfuse[Langfuse AI traces and evaluations]
    App --> Events[Transactional outbox events]
    Events --> PG[(Postgres observability schema, system of record)]
    PG --> Console[Operator observability console]
    PG --> Rollup[Nightly rollup job]
    Rollup --> PG
```

The design separates a **system of record** from **diagnostic tools**. Cost, quality, latency, errors, product funnels and alerts are written to the `observability` Postgres schema. Grafana, Sentry and Langfuse are read-throughs and deep-link targets. Vendor retention windows (roughly 14 days for metrics and 5k or 50k free-tier events) cannot erase decision data.

## Telemetry planes

### Traces

The backend OTel SDK instruments FastAPI, SQLAlchemy and httpx. Spans carry resource attributes for service name, deployment environment and the git SHA of the deployed commit. A span processor applies an allow-list to span and event attributes, so unknown fields are dropped before export. A shared trace id is carried by the `x-trace-id` and `x-cloud-trace-context` response headers and by outbox traceparent propagation, letting one journey be followed from the operator console to Grafana, Sentry and Langfuse.

### Metrics

The collector bounds cardinality before export. Status codes collapse into three classes: `success`, `client-error` and `server-error`. HTTP methods use a fixed vocabulary. Raw `http.url`, `url.path`, `url.query`, host and listener labels are deleted. Native histograms replace classic histograms. The metric set covers request duration, errors and inflight requests, cache hits and misses, and outbox claimed, fanned out, retried and dead-lettered counts.

A Grafana alert watches active series approaching the free-tier ceiling, which turns a vendor limit into an operational signal instead of a surprise bill.

### Logs

Backend logs are structured JSON with trace id context. A denylist redacts fragments such as phone, OTP, token, secret, cookie, transcript, raw body and password before a log line is emitted or exported. Only allowlisted logger prefixes and attributes cross the OTel logs bridge into Loki.

### Errors and frontend RUM

Sentry is initialised only when a DSN is present and fails safe when it is not. A `before_send` scrub walks the event, removes request data and query strings, and reuses the logging redactor. Frontend error boundaries, user feedback, replay sampling, source maps and release tagging are gated by build-time env vars and inert when the DSN is empty.

### AI tracing and evaluations

Cost and quality are recorded in Postgres. Langfuse adds observation-level traces and evaluation scores when keys are configured. Evaluation metadata contains no input or output clinical content. The free tier has no healthcare compliance agreement or healthcare data region, so that risk is explicitly accepted in [ADR-0031](../adr/0031-accepted-risk-ai-tracing-vendor-free-tier.md) and mitigated by a PHI-free allow-list and synthetic golden datasets.

## Why the system of record is Postgres

Vendor tools answer "what happened recently in this tool". The operator console answers "what did we decide and why". Those need different stores. The `observability` schema has 22 tables covering daily AI usage, per-job spend, provider health, budgets, error fingerprints, per-minute HTTP counters, product events and daily funnels, attribution edges, evaluations, security signals, CSP aggregates, alert delivery config and the alert feed.

Every aggregate is filled by consuming outbox events into the observability schema, never by reading another module's domain tables. Actor keys are one-way pseudonyms. No transcript, raw record or free-text PHI is stored here.

## Service level objectives

Formalised in [ADR-0030](../adr/0030-service-level-objectives-and-symptom-alerting.md):

| Objective             | Target                          | Window                                | Alert                      |
| :-------------------- | :------------------------------ | :------------------------------------ | :------------------------- |
| Auth token validation | p95 less than 100 ms            | dashboard window, 6 h default         | none, deliberately         |
| OTP verification      | p95 less than 400 ms            | dashboard window, 6 h default         | none, deliberately         |
| Directory search      | p95 less than 250 ms cached     | dashboard window, 6 h default         | none, deliberately         |
| AI call end to end    | p95 at or below 30 s            | rolled provider-health window         | `latency_objective_breach` |
| Care-loop latency     | median at most 7 days, proposed | 30-day cohort                         | none, tracked per stage    |
| Error rate, 5xx share | less than 1%                    | rolled day, silent below 100 requests | `error_rate_high`          |

Most objectives are measured and displayed but do not page. A user cannot experience a token validation or an internal function's p95, so alerting on those would page on causes with no symptom behind them. There is no uptime percentage objective because the PRD specifies best-effort availability; an external monitor probes `/health` instead.

## Alerting model

Alerts fire on symptoms: requests are failing, work is not finishing, an upstream refuses service, or spend departs from an actor's own history. The alert feed is a table in the system of record with severity, kind, title, payload, status and acknowledgement fields. An operator reads and acknowledges it in the console. Delivery configuration supports Slack and SMTP with retry and backoff, and Grafana carries its own small set of infrastructure alerts.

Kinds include `error_rate_high`, `latency_objective_breach`, `ai_budget`, `cost_outlier`, `provider_health_drop`, `breaker_open`, `outbox_backlog`, `outbox_dead_letter`, `queue_age`, `provider_rate_limited`, `ai_egress` and security signals such as auth failures, MFA failures, record access denial, rate limiting, prompt injection, OTP lockout and consent revocation. Webhook signature failure is reserved but deliberately deferred because no inbound receiver exists yet.

## Nightly rollup

`.github/workflows/observability-rollup.yml` runs at 02:45 UTC and supports a manual backfill. The job reads its own ledger, so the first run sweeps history and later runs roll the previous UTC day and catch up missed nights. Every write is an upsert keyed on the rolled date, and the ledger row is written in the same transaction as the aggregates. Re-rolling a day is a no-op. The monthly budget period resets from the calendar month recorded on the budget row, so no separate reset job exists.

The rollup is a scheduled workflow rather than an in-process timer because the free web process sleeps when idle. It runs directly against Postgres, never wakes the web service, and fails loudly when the database secret is missing or the database is paused.

## Operator console

The backend exposes 36 observability routes including overview, cost, business, usage, quality, latency, provider health, reliability, errors, product funnels, active users, retention cohorts, alerts and deeplinks. The console is the decision surface. Grafana is the diagnostic surface. The split is deliberate so a free vendor outage never removes an operator's ability to act.
