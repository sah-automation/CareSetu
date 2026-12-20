# CareSetu portfolio review: architecture, observability and production evidence

This folder is the deep-dive index for CareSetu, a native-language AI healthcare platform built with FastAPI, Next.js, PostgreSQL and OpenTelemetry and deployed on Vercel plus Google Cloud Run. The root [README](../../README.md) is the short entry point. These documents are written for anyone who want to verify how the production system is designed and what it actually measures.

## Read in this order

1. [Architecture and modular monolith design](architecture.md): actors, 13 schemas, outbox seams, split-origin sessions and declarative scaling.
2. [Observability architecture](observability.md): traces, metrics, logs, errors, AI evaluations, cardinality firewall, SLOs and symptom alerts.
3. [Measured production metrics](production-metrics.md): real numbers captured from the live deployment on 20 December 2026, with reproduction commands.
4. [Resume bullets and interview notes](resume.md): ATS-friendly bullets, STAR stories and a demo walkthrough.

## Source documents

The authoritative project documents are outside this folder:

- [Product requirements and features](../../docs/prd/project-prd.md)
- [System context and external integrations](../../docs/architecture/system-context.md)
- [Internal modules and cross-reference matrices](../../docs/architecture/internal-modules.md)
- [Implementation roadmap](../../docs/roadmap/implementation-roadmap.md)
- [Architecture decision records](../../docs/adr/)
- [Standards](../../docs/standards/README.md)
- [Build-session navigation guide](../../CONTEXT.md)

## Reproducibility note

Every production number in this folder comes either from a public endpoint or from read-only SQL over the live `observability` Postgres schema. No credentials, tokens or patient data appear in these documents. The measurement date, commands and exclusions are stated beside each figure in [production-metrics.md](production-metrics.md).
