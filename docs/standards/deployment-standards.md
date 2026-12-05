# Deployment Standards

Top-level rules for Cloud Run deployments via GitHub Actions. Read before editing `.github/workflows/deploy.yml` or any deploy-related scripts.

---

## 1. Source Upload Hygiene

**Rule**: Every directory used as `--source` in `gcloud run deploy` **must** have a `.gcloudignore` file at its root that excludes:

- `.venv/`, `venv/`
- `__pycache__/`, `*.pyc`, `*.pyo`
- `.pytest_cache/`, `.mypy_cache/`, `.ruff_cache/`, `.coverage`
- `var/`
- `.env`, `.env.*`
- Any local-only artifacts

**Why**: `gcloud run deploy --source DIR` reads `.gcloudignore` from `DIR`, not the repo root. Without it, host venvs/caches are uploaded and `COPY . /app` in the Dockerfile overwrites the builder venv → `uvicorn: not found`.

**Verification**: Pre-commit hook `check-gcloudignore` (see `.pre-commit-config.yaml`) validates this on every commit.

---

## 2. Cloud Run v1 API - Secret Binding Path

**Rule**: When parsing `gcloud run revisions describe --format=json` (or `services describe`), secret environment variables use the **v1** shape:

```json
"env": [
  {
    "name": "APP_SECRETS_JSON",
    "valueFrom": {
      "secretKeyRef": {
        "name": "APP_SECRETS_JSON",
        "key": "latest"
      }
    }
  }
]
```

**Correct jq path**: `.spec.containers[0].env[]?.valueFrom.secretKeyRef.name`

**Incorrect (v2) path**: `.valueSource.secretKeyRef.name` - returns empty string, causing silent `test` failures.

---

## 3. Secret Manager - Raw Payload Access

**Rule**: To read a secret's payload for validation, use:

```bash
gcloud secrets versions access latest --secret=SECRET_NAME
```

**Do not** add `--format=json`. The default output is the raw UTF-8 payload. `--format=json` wraps it in `AccessSecretVersionResponse` (`{"name":...,"payload":{"data":"<base64>"}}`).

---

## 4. Cloud Run Jobs - Canary / Validation Jobs

**Rule**: Any `build_profile_media_store` (or similar factory) call with `backend="supabase"` **must** provide:

- `retry_policy: ProfileMediaRetryPolicy(...)` with all five fields
- `timeout_seconds: float`

**Defaults** come from `app.config` (`DEFAULT_PROFILE_MEDIA_*`). Import and use them; do not hardcode.

**Rationale**: The builder validates these at call time and raises immediately if missing. The canary job fails before any I/O.

---

## 5. `gcloud run jobs execute --wait` Is Sufficient

**Rule**: Do not follow `gcloud run jobs execute --wait` with a separate `gcloud run jobs executions describe ... | test "$state" = COMPLETE`. The `--wait` flag:

- Blocks until the execution reaches a terminal state
- Exits with code 0 on `COMPLETE`, non-zero on `FAILED`
- Is the canonical success check

The redundant `describe` + `test` is flaky (race/whitespace) and has caused false failures.

---

## 5. Environment Variable Construction

**Rule**: Use `--set-env-vars` with comma-separated `KEY=VALUE` pairs. For secrets, use `--set-secrets "ENV_VAR=SECRET_NAME:latest"`. Do not mix `--update-env-vars` (merge) and `--set-env-vars` (replace) in the same command unless intentional.

---

## 6. Traffic Promotion

**Rule**: After canary passes, promote with:

```bash
gcloud run services update-traffic SERVICE --region REGION --to-latest
```

Then run the **serving** secret binding assertion against the revision serving 100% traffic (`.status.traffic[] | select(.percent == 100)`), not `.status.latestCreatedRevisionName`.

---

## 7. Verification Order (Enforced by Unit Test)

The deploy gate steps must run in this order:

1. `Assert consolidated profile media secrets` (local `uv run` verify)
2. `Build and deploy backend to Cloud Run`
3. `Assert candidate Cloud Run env and secret bindings` (candidate revision)
4. `Run profile media canary on candidate revision before traffic shift`
5. `Route traffic to latest Cloud Run revision`
6. `Assert serving Cloud Run secret binding` (traffic revision)

---

## 8. Flaky Test Handling

The frontend test `OperatorProfilePage name save (#868) > surfaces a save failure with its API trace id` is marked `test.flaky` (Vitest) with retries=3. If it fails, rerun the unit test job only (`gh run rerun <run-id> --failed`). Do not block deploys on this known flake.

---

## 9. Pre-Commit Hooks for Deploy Safety

The following hooks run in `pre-commit` (see `.pre-commit-config.yaml`):

- `check-gcloudignore`: Ensures every `--source` directory in `deploy.yml` has a `.gcloudignore`
- `check-deploy-yaml`: Validates jq paths use `.valueFrom.secretKeyRef` and no `--format=json` on `secrets versions access`

Run `npm run lint` before pushing deploy changes.

---

## 10. Debugging Checklist

If a deploy fails, check in order:

1. Cloud Run revision logs for `uvicorn` / startup errors
2. `deploy-cloudrun` job log for assertion step output
3. Canary job execution logs (`gcloud run jobs executions describe ...`)
4. Secret Manager secret version contents (`gcloud secrets versions access latest --secret=APP_SECRETS_JSON`)
5. Revision env bindings (`gcloud run revisions describe REV --format=json | jq '.spec.containers[0].env'`)
