"""#986: the Cloud Run deploy gate proves media secrets before traffic shift."""

from __future__ import annotations

import asyncio
import base64
import json
from pathlib import Path
from typing import Any

import pytest
import yaml
from scripts.verify_profile_media_secret import verify

from scripts import profile_media_canary

REPO_ROOT = Path(__file__).resolve().parents[2]
WORKFLOW_PATH = REPO_ROOT / ".github" / "workflows" / "deploy.yml"
LIVE_LOOP_PATH = REPO_ROOT / "scripts" / "live-checks" / "986-profile-media-read.cjs"
_MEDIA_KEY = base64.b64encode(bytes(range(32))).decode()
_SERVICE_ROLE_KEY = "test-service-role-key"


def _blob(**overrides: str) -> str:
    blob = {
        "profile_media_key": _MEDIA_KEY,
        "supabase_service_role_key": _SERVICE_ROLE_KEY,
    }
    blob.update(overrides)
    return json.dumps(blob)


def _workflow() -> dict[str, Any]:
    return yaml.safe_load(WORKFLOW_PATH.read_text(encoding="utf-8"))


def test_secret_gate_reports_fingerprints_without_values() -> None:
    report = "\n".join(verify(_blob()))

    assert "profile_media_key present=true length=" in report
    assert "supabase_service_role_key present=true length=" in report
    assert "fingerprint=" in report
    assert _MEDIA_KEY not in report
    assert _SERVICE_ROLE_KEY not in report


@pytest.mark.parametrize(
    ("blob", "expected"),
    [
        (_blob(profile_media_key=""), "profile_media_key.*empty"),
        (
            _blob(profile_media_key=base64.b64encode(b"short").decode()),
            "profile_media_key.*32-byte",
        ),
        (_blob(supabase_service_role_key=""), "supabase_service_role_key.*empty"),
    ],
)
def test_secret_gate_rejects_unusable_blob(blob: str, expected: str) -> None:
    with pytest.raises(ValueError, match=expected):
        verify(blob)


class _FakeCanaryStore:
    async def save(self, *, data: bytes, subject_id: int, prefix: str) -> str:
        return "doctor/0/canary"

    async def read(self, *, object_key: str) -> bytes:
        return profile_media_canary._CANARY_BYTES

    async def delete(self, *, object_key: str) -> None:
        return None

    async def close(self) -> None:
        return None


def test_canary_builds_supabase_store_with_retry_and_timeout(monkeypatch: Any) -> None:
    captured: dict[str, Any] = {}

    def fake_build(root: str, b64_key: str, **kwargs: Any) -> _FakeCanaryStore:
        captured["root"] = root
        captured["b64_key"] = b64_key
        captured.update(kwargs)
        return _FakeCanaryStore()

    monkeypatch.setattr(profile_media_canary, "build_profile_media_store", fake_build)
    asyncio.run(
        profile_media_canary._canary(_MEDIA_KEY, _SERVICE_ROLE_KEY, "https://example.supabase.co")
    )

    assert captured["backend"] == "supabase"
    assert captured["retry_policy"] is not None
    assert captured["timeout_seconds"] is not None


def test_canary_and_binding_assertions_precede_traffic_shift() -> None:
    job = _workflow()["jobs"]["deploy-cloudrun"]
    steps = job["steps"]
    names = [step["name"] for step in steps if "name" in step]

    assert names.index("Assert consolidated profile media secrets") < names.index(
        "Build and deploy backend to Cloud Run"
    )
    assert names.index("Assert candidate Cloud Run env and secret bindings") < names.index(
        "Run profile media canary on candidate revision before traffic shift"
    )
    assert names.index(
        "Run profile media canary on candidate revision before traffic shift"
    ) < names.index("Route traffic to latest Cloud Run revision")
    assert names.index("Route traffic to latest Cloud Run revision") < names.index(
        "Assert serving Cloud Run secret binding"
    )

    named_steps = [step for step in steps if "name" in step]
    deploy_run = next(
        step["run"]
        for step in named_steps
        if step["name"] == "Build and deploy backend to Cloud Run"
    )
    assert "APP_SECRETS_JSON=APP_SECRETS_JSON:latest" in deploy_run
    binding_check = next(
        step["run"]
        for step in named_steps
        if step["name"] == "Assert candidate Cloud Run env and secret bindings"
    )
    assert ".status.latestCreatedRevisionName" in binding_check
    assert ".valueFrom.secretKeyRef.name" in binding_check
    assert ".valueSource.secretKeyRef.name" not in binding_check
    assert "gcloud secrets versions access latest --secret={} --format=json" not in binding_check
    canary_run = next(
        step["run"]
        for step in named_steps
        if step["name"] == "Run profile media canary on candidate revision before traffic shift"
    )
    assert "gcloud run jobs execute" in canary_run
    assert "--wait" in canary_run
    assert "--args=-m,scripts.profile_media_canary" in canary_run
    serving_check = next(
        step["run"]
        for step in named_steps
        if step["name"] == "Assert serving Cloud Run secret binding"
    )
    assert ".status.traffic[]" in serving_check


def test_agent_runnable_live_loop_asserts_the_captured_operator_symptom() -> None:
    source = LIVE_LOOP_PATH.read_text(encoding="utf-8")

    assert "/v1/operator/profile/photo" in source
    assert "OPERATOR_PROFILE_PHOTO_STORE_UNAVAILABLE" in source
    assert "trace_id" in source
    assert "LIVE_OPERATOR_ACCESS_TOKEN" in source
    assert "GCP_PROJECT_ID and a response trace_id are required" in source
    assert "SKIP" not in source


class _FakeCanaryStore:
    async def save(self, *, data: bytes, subject_id: int, prefix: str) -> str:
        return "doctor/0/canary"

    async def read(self, *, object_key: str) -> bytes:
        return profile_media_canary._CANARY_BYTES

    async def delete(self, *, object_key: str) -> None:
        return None

    async def close(self) -> None:
        return None


def test_canary_builds_supabase_store_with_retry_and_timeout(monkeypatch: Any) -> None:
    captured: dict[str, Any] = {}

    def fake_build(root: str, b64_key: str, **kwargs: Any) -> _FakeCanaryStore:
        captured["root"] = root
        captured["b64_key"] = b64_key
        captured.update(kwargs)
        return _FakeCanaryStore()

    monkeypatch.setattr(profile_media_canary, "build_profile_media_store", fake_build)
    asyncio.run(
        profile_media_canary._canary(_MEDIA_KEY, _SERVICE_ROLE_KEY, "https://example.supabase.co")
    )

    assert captured["backend"] == "supabase"
    assert captured["retry_policy"] is not None
    assert captured["timeout_seconds"] is not None
