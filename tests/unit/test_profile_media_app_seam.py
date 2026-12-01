"""#986: profile-media recovery proven at the protected photo-read HTTP seam.

The app is built through ``create_app`` with the real settings, store factory,
facades and routes. Only the Supabase HTTP transport is faked, so secret-blob
precedence, store construction, decryption, error mapping and the response
envelope are all exercised together. No real provider or database is reached.
"""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import uuid
from collections.abc import Callable
from datetime import UTC, datetime
from types import SimpleNamespace

import httpx
import pytest
from fastapi.testclient import TestClient

from app import main
from modules.iam.domain.jwt import issue_token

_SIGNING_KEY = "profile-media-seam-signing-key"
_MEDIA_KEY = base64.b64encode(bytes(range(32))).decode()
_OTHER_MEDIA_KEY = base64.b64encode(bytes(range(32, 64))).decode()
_ROLE_KEY = "test-service-role-key"
_SUPABASE_URL = "https://abc.supabase.co"
_OBJECT_PREFIX = "/storage/v1/object/profile-media/"
_OBJECT_KEY = "patient/7/seed.enc"
_JPEG_BYTES = b"\xff\xd8\xff\xe0" + b"\x00" * 32


def _blob(**overrides: str) -> dict[str, str]:
    blob = {"profile_media_key": _MEDIA_KEY, "supabase_service_role_key": _ROLE_KEY}
    blob.update(overrides)
    return blob


def _prepare_env(
    monkeypatch: pytest.MonkeyPatch,
    *,
    blob: dict[str, str] | None = None,
    attempts: int = 1,
    threshold: int = 1,
) -> None:
    monkeypatch.setenv("APP_ENVIRONMENT", "production")
    monkeypatch.setenv("APP_SECRETS_JSON", json.dumps(_blob() if blob is None else blob))
    monkeypatch.setenv("PROFILE_MEDIA_BACKEND", "supabase")
    monkeypatch.setenv("SUPABASE_URL", _SUPABASE_URL)
    monkeypatch.setenv("GATEWAY_JWT_VERIFY_ENABLED", "true")
    monkeypatch.setenv("GATEWAY_JWT_SIGNING_KEY", _SIGNING_KEY)
    monkeypatch.setenv("PROFILE_MEDIA_MAX_ATTEMPTS", str(attempts))
    monkeypatch.setenv("PROFILE_MEDIA_CIRCUIT_BREAKER_THRESHOLD", str(threshold))
    monkeypatch.setenv("PROFILE_MEDIA_BACKOFF_SECONDS", "0.01")


def _memory_handler(objects: dict[str, bytes]) -> Callable[[httpx.Request], httpx.Response]:
    def _handler(request: httpx.Request) -> httpx.Response:
        object_key = request.url.path.split(_OBJECT_PREFIX, 1)[-1]
        if request.method == "POST":
            objects[object_key] = request.content
            return httpx.Response(200, request=request)
        if request.method == "GET":
            content = objects.get(object_key)
            if content is None:
                return httpx.Response(404, request=request)
            return httpx.Response(200, content=content, request=request)
        if request.method == "DELETE":
            objects.pop(object_key, None)
            return httpx.Response(200, request=request)
        return httpx.Response(405, request=request)

    return _handler


def _client(
    monkeypatch: pytest.MonkeyPatch,
    handler: Callable[[httpx.Request], httpx.Response],
    *,
    blob: dict[str, str] | None = None,
    attempts: int = 1,
    threshold: int = 1,
) -> tuple[TestClient, object]:
    _prepare_env(monkeypatch, blob=blob, attempts=attempts, threshold=threshold)
    real_builder = main.build_profile_media_store

    def _build(*args: object, **kwargs: object) -> object:
        kwargs["client"] = httpx.AsyncClient(transport=httpx.MockTransport(handler))
        return real_builder(*args, **kwargs)

    monkeypatch.setattr(main, "build_profile_media_store", _build)
    app = main.create_app()
    return TestClient(app), app


def _token(scope: str, *, subject_id: int = 7) -> dict[str, str]:
    token = issue_token(
        jti=uuid.uuid4().hex,
        subject_id=subject_id,
        scope=scope,
        signing_key=_SIGNING_KEY,
        now=datetime.now(UTC),
    )
    return {"Authorization": f"Bearer {token}"}


def _stub_profile(
    monkeypatch: pytest.MonkeyPatch,
    app: object,
    *,
    photo_ref: str | None = _OBJECT_KEY,
) -> None:
    identity = app.state.iam_facade._identity

    async def _patient_profile(identity_id: int) -> SimpleNamespace:
        return SimpleNamespace(photo_ref=photo_ref)

    async def _operator_profile(identity_id: int) -> SimpleNamespace:
        return SimpleNamespace(photo_ref=photo_ref)

    monkeypatch.setattr(identity, "get_patient_profile", _patient_profile)
    monkeypatch.setattr(identity, "get_operator_profile", _operator_profile)


def _reject(status_code: int) -> Callable[[httpx.Request], httpx.Response]:
    def _handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(status_code, request=request)

    return _handler


def test_secret_blob_wins_over_individual_env_through_create_app(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("PROFILE_MEDIA_KEY", _OTHER_MEDIA_KEY)
    client, app = _client(monkeypatch, _memory_handler({}))

    assert app.state.settings.profile_media_key == _MEDIA_KEY
    assert client.get("/health").status_code == 200


@pytest.mark.parametrize(
    ("blob", "expected"),
    [
        ({k: v for k, v in _blob().items() if k != "profile_media_key"}, "PROFILE_MEDIA_KEY"),
        (_blob(profile_media_key=""), "PROFILE_MEDIA_KEY"),
        (_blob(supabase_service_role_key=""), "SUPABASE_SERVICE_ROLE_KEY"),
    ],
)
def test_production_remote_fails_fast_on_missing_blob_keys(
    monkeypatch: pytest.MonkeyPatch, blob: dict[str, str], expected: str
) -> None:
    _prepare_env(monkeypatch, blob=blob)

    with pytest.raises(ValueError, match=expected):
        main.create_app()


def test_production_remote_fails_fast_without_consolidated_blob(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _prepare_env(monkeypatch)
    monkeypatch.setenv("PROFILE_MEDIA_KEY", _MEDIA_KEY)
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", _ROLE_KEY)
    monkeypatch.delenv("APP_SECRETS_JSON")

    with pytest.raises(ValueError, match="APP_SECRETS_JSON is required in production"):
        main.create_app()


def test_boot_log_reports_fingerprints_and_retry_policy_without_secrets(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.INFO)
    _client(monkeypatch, _memory_handler({}))
    line = next(
        record.getMessage() for record in caplog.records if "profile media config" in record.message
    )

    assert "backend=supabase" in line
    assert "bucket=profile-media" in line
    assert "media_key_fingerprint=" in line
    assert "service_role_key_fingerprint=" in line
    assert "retry_policy=" in line
    assert _MEDIA_KEY not in caplog.text
    assert _ROLE_KEY not in caplog.text


@pytest.mark.parametrize(
    ("provider_status", "expected_status"),
    [(200, 200), (404, 404), (401, 503), (403, 503), (500, 503), (503, 503)],
)
def test_patient_read_maps_provider_outcomes_without_a_generic_500(
    monkeypatch: pytest.MonkeyPatch,
    provider_status: int,
    expected_status: int,
) -> None:
    objects: dict[str, bytes] = {}
    handler = _memory_handler(objects) if provider_status == 200 else _reject(provider_status)
    client, app = _client(monkeypatch, handler)
    photo_ref = _OBJECT_KEY
    if provider_status == 200:
        photo_ref = asyncio.run(app.state.profile_media_store.save(data=_JPEG_BYTES, subject_id=7))
    _stub_profile(monkeypatch, app, photo_ref=photo_ref)

    response = client.get("/v1/me/photo", headers=_token("patient"))

    assert response.status_code == expected_status
    if expected_status == 200:
        assert response.content == _JPEG_BYTES
    elif expected_status == 404:
        assert response.json()["code"] == "PROFILE_PHOTO_NOT_FOUND"
    else:
        body = response.json()
        assert body["code"] == "PATIENT_PROFILE_PHOTO_STORE_UNAVAILABLE"
        assert body["trace_id"]


def test_patient_read_reports_phifree_provider_fields(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.WARNING)
    client, app = _client(monkeypatch, _reject(500))
    _stub_profile(monkeypatch, app)

    response = client.get("/v1/me/photo", headers=_token("patient"))

    assert response.status_code == 503
    exhaustion = next(
        record for record in caplog.records if "profile media retry exhausted" in record.message
    )
    assert getattr(exhaustion, "operation", None) == "read"
    assert getattr(exhaustion, "status_code", None) == 500
    assert getattr(exhaustion, "retryable", None) is True
    assert getattr(exhaustion, "key_fingerprint", None)
    assert _OBJECT_KEY not in caplog.text
    assert _MEDIA_KEY not in caplog.text
    assert any("iam_upstream_failure" in record.getMessage() for record in caplog.records)


def test_patient_read_reports_phifree_rejection_fields(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.WARNING)
    client, app = _client(monkeypatch, _reject(403))
    _stub_profile(monkeypatch, app)

    response = client.get("/v1/me/photo", headers=_token("patient"))

    assert response.status_code == 503
    rejection = next(
        record for record in caplog.records if "profile media operation rejected" in record.message
    )
    assert getattr(rejection, "operation", None) == "read"
    assert getattr(rejection, "status_code", None) == 403
    assert getattr(rejection, "retryable", None) is False
    assert getattr(rejection, "key_fingerprint", None)
    assert _ROLE_KEY not in caplog.text


def test_patient_read_maps_network_failure(monkeypatch: pytest.MonkeyPatch) -> None:
    def _network(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("network down")

    client, app = _client(monkeypatch, _network)
    _stub_profile(monkeypatch, app)

    response = client.get("/v1/me/photo", headers=_token("patient"))

    assert response.status_code == 503
    assert response.json()["code"] == "PATIENT_PROFILE_PHOTO_STORE_UNAVAILABLE"


def test_patient_read_maps_integrity_failure_with_diagnostic_log(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.CRITICAL)

    def _tampered(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, content=b"not-a-valid-ciphertext", request=request)

    client, app = _client(monkeypatch, _tampered)
    _stub_profile(monkeypatch, app)

    response = client.get("/v1/me/photo", headers=_token("patient"))

    assert response.status_code == 503
    assert response.json()["code"] == "PATIENT_PROFILE_PHOTO_STORE_UNAVAILABLE"
    integrity = next(
        record for record in caplog.records if "profile media integrity failure" in record.message
    )
    assert getattr(integrity, "operation", None) == "read"
    assert getattr(integrity, "retryable", None) is False
    assert getattr(integrity, "key_fingerprint", None)
    assert _OBJECT_KEY not in caplog.text


def test_patient_read_answers_circuit_open_after_threshold(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.WARNING)
    client, app = _client(monkeypatch, _reject(500))
    _stub_profile(monkeypatch, app)
    first = client.get("/v1/me/photo", headers=_token("patient"))
    caplog.clear()

    second = client.get("/v1/me/photo", headers=_token("patient"))

    assert first.status_code == second.status_code == 503
    circuit_open = next(
        record for record in caplog.records if "profile media circuit open" in record.getMessage()
    )
    assert getattr(circuit_open, "operation", None) == "read"
    assert getattr(circuit_open, "status_code", None) == 503
    assert getattr(circuit_open, "retryable", None) is False
    assert getattr(circuit_open, "key_fingerprint", None)


def test_operator_read_answers_typed_503_at_the_same_http_seam(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.WARNING)
    client, app = _client(monkeypatch, _reject(401))
    _stub_profile(monkeypatch, app, photo_ref="operator/7/seed.enc")

    response = client.get("/v1/operator/profile/photo", headers=_token("operator"))

    assert response.status_code == 503
    body = response.json()
    assert body["code"] == "OPERATOR_PROFILE_PHOTO_STORE_UNAVAILABLE"
    assert body["trace_id"]
    assert any(
        "iam_upstream_failure" in record.getMessage()
        and "OPERATOR_PROFILE_PHOTO_STORE_UNAVAILABLE" in record.getMessage()
        for record in caplog.records
    )
