# ADR-0030: Deploy Pipeline Fixes - Root Causes & Permanent Guards

## Status

Accepted - all fixes merged and verified in Deploy run `46886536756` (2026-12-02).

## Context

The Cloud Run deploy pipeline (`deploy.yml` → `deploy-cloudrun` job) had a cascade of silent failures that blocked every deploy since PR #992. Each fix revealed the next failure. This ADR records the five root causes, their fixes, and the regression guards so future agents never re-learn these.

---

## Failure 1: `uvicorn: not found` at Container Startup

**Symptom**: Cloud Run revision crashed immediately with `/bin/sh: 1: .venv/bin/uvicorn: not found`.

**Root Cause**: The `deploy-cloudrun` job ran `uv run python -m scripts.verify_profile_media_secret` with `working-directory: apps/backend`. This created `apps/backend/.venv` on the GitHub runner. `gcloud run deploy --source apps/backend` reads `.gcloudignore` from the **upload root** (`apps/backend`), not the repo root. Since `apps/backend/.gcloudignore` didn't exist, the host `.venv` was uploaded. The Dockerfile's `COPY . /app` (after `COPY --from=builder /app/.venv /app/.venv`) overwrote the builder venv with the runner venv. The runner venv's `bin/uvicorn` shebang pointed to a path that didn't exist in the container.

**Fix** (PR #1002): Added `apps/backend/.gcloudignore` excluding `.venv/`, caches, `var/`, `.env*`.

**Regression Guard**:

- Unit test `test_profile_media_deploy_gate.py` asserts the deployment step uses `--source apps/backend` and that `.gcloudignore` exists at that path (can be extended).
- **Pre-commit hook** (new): validates every directory used as `--source` in `deploy.yml` has a `.gcloudignore` file.

---

## Failure 2: Secret Binding Assertion - Wrong JSON Path

**Symptom**: Post-deploy assertion `test "$secret_name" = APP_SECRETS_JSON` failed silently (exit code 1, no output).

**Root Cause**: The assertion read `.spec.containers[0].env[]?.valueSource.secretKeyRef.name` from `gcloud run revisions describe --format=json`. Cloud Run v1 API uses `.valueFrom.secretKeyRef.name`, not `.valueSource`. The path returned empty string, so the string equality test failed.

**Fix** (PR #1003): Changed all three occurrences (candidate check ×2, serving check ×1) to `.valueFrom.secretKeyRef.name`.

**Regression Guard**:

- `test_profile_media_deploy_gate.py` asserts:
  - `".valueFrom.secretKeyRef.name" in binding_check`
  - `".valueSource.secretKeyRef.name" not in binding_check`

---

## Failure 3: Secret Blob Validation - Wrapper vs Raw Payload

**Symptom**: `APP_SECRETS_JSON is missing required key: prometheus_remote_write_headers` despite the secret containing the key.

**Root Cause**: `gcloud secrets versions access latest --secret=X --format=json` returns the Secret Manager `AccessSecretVersionResponse` wrapper:

```json
{ "name": "projects/.../versions/3", "payload": { "data": "<base64>" } }
```

The assertion ran `jq has("prometheus_remote_write_headers")` against this wrapper, which lacks the key at top level.

**Fix** (PR #1004): Removed `--format=json`; default output is the raw secret payload (UTF-8 JSON text).

**Regression Guard**:

- `test_profile_media_deploy_gate.py` asserts:
  - `"gcloud secrets versions access latest --secret={} --format=json" not in binding_check`

---

## Failure 4: Canary Job - Missing Required Constructor Args

**Symptom**: `gcloud run jobs execute` failed ~2.7s after start; execution state `FAILED`.

**Root Cause**: `scripts/profile_media_canary.py` called `build_profile_media_store(backend="supabase", ...)` without `retry_policy` or `timeout_seconds`. The builder raises immediately:

```
ValueError: Supabase profile media requires a retry policy
```

**Fix** (PR #1005): Passed production defaults from `app.config`:

```python
retry_policy=ProfileMediaRetryPolicy(
    max_attempts=DEFAULT_PROFILE_MEDIA_MAX_ATTEMPTS,
    backoff_seconds=DEFAULT_PROFILE_MEDIA_BACKOFF_SECONDS,
    jitter_fraction=DEFAULT_PROFILE_MEDIA_JITTER_FRACTION,
    circuit_breaker_threshold=DEFAULT_PROFILE_MEDIA_CIRCUIT_BREAKER_THRESHOLD,
    circuit_breaker_cooldown_seconds=DEFAULT_PROFILE_MEDIA_CIRCUIT_BREAKER_COOLDOWN_SECONDS,
),
timeout_seconds=DEFAULT_PROFILE_MEDIA_TIMEOUT_SECONDS,
```

**Regression Guard**:

- `test_profile_media_deploy_gate.py` adds `test_canary_builds_supabase_store_with_retry_and_timeout` that monkeypatches `build_profile_media_store` and asserts `retry_policy` and `timeout_seconds` are passed.

---

## Failure 5: Canary Step - Redundant State Check After `--wait`

**Symptom**: Canary execution succeeded (`COMPLETE`), but the step failed with exit code 1 after `gcloud run jobs executions describe ... | test "$state" = COMPLETE`.

**Root Cause**: The script ran `gcloud run jobs execute --wait` (which blocks until COMPLETE and exits 0 on success) then redundantly queried the execution state with a separate `describe` call. The extra `test "$state" = COMPLETE` was flaky (race/whitespace) and caused a false failure.

**Fix** (PR #1006): Simplified to just `gcloud run jobs execute --wait`, which validates success via its exit code.

**Regression Guard**:

- `test_profile_media_deploy_gate.py` asserts `gcloud run jobs execute` with `--wait` present and no post-wait `describe`/`test` pattern.

---

## Related PRs

- #1002: `fix(deploy): exclude .venv and caches from Cloud Run source upload`
- #1003: `fix(deploy): read Cloud Run v1 secretKeyRef from valueFrom`
- #1004: `fix(deploy): read raw APP_SECRETS_JSON payload, not Secret Manager wrapper`
- #1005: `fix(canary): pass retry policy and timeout to Supabase media store`
- #1006: `fix(deploy): simplify canary step, rely on gcloud --wait exit code`

---

## Verification

Deploy run `46886536756` (head `362834a`) completed **success**:

- All CI gates (lint, typecheck, unit, integration, e2e, security, migration)
- Migrate + seed (Supabase)
- Cloud Run deploy (revision `caresetu-backend-00063-xyz`)
- Profile media canary (execution `caresetu-profile-media-canary-xyz` → `COMPLETE`)
- Traffic promotion (`update-traffic --to-latest`)
- Live verify (A2 load sweep, B2 security posture, D smoke)

---

## Quick Reference for Future Agents

| If you see…                                    | Check…                                       | Fix                                     |
| ---------------------------------------------- | -------------------------------------------- | --------------------------------------- |
| `uvicorn: not found`                           | `.gcloudignore` at `--source` root           | Add `.gcloudignore` excluding `.venv/`  |
| Silent `test` failure in secret binding        | `.valueFrom` vs `.valueSource`               | Use `.valueFrom.secretKeyRef.name`      |
| Secret key missing but secret has it           | `--format=json` on `secrets versions access` | Remove `--format=json`                  |
| Canary fails fast with "requires retry policy" | `build_profile_media_store` kwargs           | Pass `retry_policy` + `timeout_seconds` |
| Canary succeeds but step fails after           | Redundant `describe` after `--wait`          | Remove post-wait state check            |
