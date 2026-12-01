"""PHASE-2 T8: gateway edge enforcement + RBAC + rate limiting (ticket #59).

Acceptance contract from the brief: ``jwt_verify`` verifies the access JWT and
attaches a ``Principal`` with the resolved RBAC scope; anonymous, malformed,
expired, unsigned, and wrong-signed requests are denied on protected routes
(no accept-all fallback); an authenticated patient resolves to own-record-only
scope; rate limiting applies to the OTP + auth endpoints; and the protected
route admits/denies at the app level.

Seam 2 from spec #51: the gateway middleware is tested at the app level with
real tokens minted by the module's own ``issue_token`` against the same signing
key the app resolves.
"""

from __future__ import annotations

import base64
import json
import logging
import time
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Annotated

import pytest
from fastapi import Depends
from fastapi.testclient import TestClient
from starlette.requests import Request
from starlette.responses import Response

from app.config import Settings, get_settings
from app.gateway.principal import Principal
from app.gateway.rate_limit import _MAX_TRACKED_BUCKETS, RateLimitMiddleware
from app.gateway.rbac import require_admin, require_patient, resolve_scope_roles
from app.main import create_app
from modules.iam.domain.jwt import issue_token
from modules.iam.facade import RegisterPatientResult, VerifyOtpResult

_SIGNING_KEY = "unit-test-gateway-signing-key"

_TRACE_ID = "unit-trace-1234abcd"

_RESULT = RegisterPatientResult(
    outcome="sent",
    phone_e164="+919876543210",
    identity_id=7,
    challenge_id=42,
    is_existing=False,
    flow="register",
    expires_in_seconds=300,
    cooldown_remaining_seconds=60,
    attempts_left=5,
)


class StubFacade:
    """Facade stand-in so auth routes and ``/v1/me`` answer without a database.

    ``access_denials`` records the identities whose 403 the gateway asked the
    facade to audit (PHASE-2 REM T7, #87), so tests can pin the emission and
    its absence. ``identity_phone`` answers the protected route's one-column
    phone lookup with the registered fixture identity's number (PHASE-2.6
    T05, #196).
    """

    def __init__(self) -> None:
        self.access_denials: list[int] = []

    async def register_patient(self, phone: str) -> RegisterPatientResult:
        return _RESULT

    async def verify_otp(self, phone: str, otp: str) -> VerifyOtpResult:
        return VerifyOtpResult(outcome="verified", phone_e164=_RESULT.phone_e164)

    async def emit_access_denied(self, identity_id: int) -> None:
        self.access_denials.append(identity_id)

    async def identity_phone(self, identity_id: int) -> str:
        return _RESULT.phone_e164


class FailingEmitFacade(StubFacade):
    """A facade whose access-denial emission fails, to prove the 403 survives."""

    async def emit_access_denied(self, identity_id: int) -> None:
        raise RuntimeError("outbox unavailable")


def _issue_access_token(
    *,
    subject_id: int = 7,
    scope: str = "patient",
    now: datetime | None = None,
    key: str = _SIGNING_KEY,
    tier: str | None = None,
) -> str:
    """A valid HS256 access JWT minted exactly like ``issue_session`` does."""
    return issue_token(
        jti=uuid.uuid4().hex,
        subject_id=subject_id,
        scope=scope,
        signing_key=key,
        now=now or datetime.now(UTC),
        tier=tier,
    )


def _unsigned_token(subject_id: int = 7) -> str:
    """An ``alg: none`` JWT the gateway must refuse as unsigned."""

    def b64url(raw: bytes) -> str:
        return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")

    header = b64url(
        json.dumps({"alg": "none", "typ": "JWT"}, separators=(",", ":"), sort_keys=True).encode()
    )
    payload = b64url(
        json.dumps(
            {
                "jti": "unsigned-jti",
                "sub": str(subject_id),
                "scope": "patient",
                "iat": 1_000_000,
                "exp": 9_999_999_999,
            },
            separators=(",", ":"),
            sort_keys=True,
        ).encode()
    )
    return f"{header}.{payload}."


def _probe_client(settings: Settings) -> TestClient:
    """An app that reports the gateway's effect on request state (ticket #29 pattern)."""

    app = create_app(settings=settings)

    @app.get("/probe")
    def probe(request: Request) -> dict[str, object]:
        state = request.state
        principal: Principal | None = getattr(state, "principal", None)
        return {
            "principal_subject": principal.subject_id if principal else None,
            "principal_authenticated": principal.is_authenticated if principal else None,
            "principal_roles": list(principal.roles) if principal else None,
            "rate_limit_checked": getattr(state, "gateway_rate_limit_checked", False),
        }

    @app.get("/v1/auth/probe")
    def auth_probe(request: Request) -> dict[str, object]:
        return {"rate_limit_checked": getattr(request.state, "gateway_rate_limit_checked", False)}

    return TestClient(app)


def _protected_client(
    settings: Settings | None = None, facade: StubFacade | None = None
) -> TestClient:
    """The real app: the ``/v1/me`` protected route proves admit/deny.

    ``app.state.iam_facade`` is replaced after the app is built - with
    ``facade`` when given, else a fresh ``StubFacade`` - so every route answer
    resolves without a database: the 403 path's access-denial emission
    (PHASE-2 REM T7, #87) and the admitted ``/v1/me`` phone lookup (PHASE-2.6
    T05, #196) both go through that seam. The middleware's ``validate_token``
    is stateless (signature + expiry only) and keeps working off the real
    facade it was bound to at build time.
    """
    if settings is None:
        settings = Settings(gateway_jwt_verify_enabled=True, gateway_jwt_signing_key=_SIGNING_KEY)
    app = create_app(settings=settings)
    app.state.iam_facade = facade if facade is not None else StubFacade()
    return TestClient(app)


def _patient_only_client(
    settings: Settings | None = None, facade: StubFacade | None = None
) -> TestClient:
    """App with a patient-only probe route for 403 access-denial testing.

    ``/v1/me`` now admits any authenticated principal, so the 403 audit-emit
    coverage moves here - a patient-only route that still raises
    ``InsufficientScopeError`` for a ``superadmin`` token.
    """
    if settings is None:
        settings = Settings(gateway_jwt_verify_enabled=True, gateway_jwt_signing_key=_SIGNING_KEY)
    app = create_app(settings=settings)
    app.state.iam_facade = facade if facade is not None else StubFacade()

    @app.get("/v1/probe/patient")
    async def patient_probe(
        request: Request, principal: Annotated[Principal, Depends(require_patient)]
    ) -> dict[str, str]:
        return {"subject_id": principal.subject_id}

    return TestClient(app)


def _admin_only_client(
    settings: Settings | None = None, facade: StubFacade | None = None
) -> TestClient:
    """App with an admin-only probe route (spec #761 tier guard)."""
    if settings is None:
        settings = Settings(gateway_jwt_verify_enabled=True, gateway_jwt_signing_key=_SIGNING_KEY)
    app = create_app(settings=settings)
    app.state.iam_facade = facade if facade is not None else StubFacade()

    @app.get("/v1/probe/admin")
    async def admin_probe(
        request: Request, principal: Annotated[Principal, Depends(require_admin)]
    ) -> dict[str, object]:
        return {"subject_id": principal.subject_id, "tier": principal.tier}

    return TestClient(app)


def _bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _with_trace(headers: dict[str, str] | None = None) -> dict[str, str]:
    return {**(headers or {}), "X-Request-Id": _TRACE_ID}


def _assert_gateway_rejection_logged(caplog: pytest.LogCaptureFixture, trace_id: str) -> None:
    """One ``gateway_rejection`` line carries the same id as the envelope."""
    assert any(
        "gateway_rejection" in record.getMessage() and f"trace_id={trace_id}" in record.getMessage()
        for record in caplog.records
    )


def _dispatch_request(
    client_ip: str, *, path: str = "/v1/auth/register", method: str = "POST"
) -> Request:
    """A crafted HTTP scope presenting ``client_ip`` as the caller's host.

    ``TestClient`` hardcodes a single client IP, so the per-IP isolation tests
    (B4) build their own scopes and drive ``RateLimitMiddleware.dispatch``
    directly instead of going through the app. ``path``/``method`` are
    overridable so the intake-surface scope tests reuse the same harness.
    """
    return Request(
        scope={
            "type": "http",
            "method": method,
            "scheme": "http",
            "path": path,
            "raw_path": path.encode(),
            "query_string": b"",
            "root_path": "",
            "headers": [],
            "client": (client_ip, 12345),
            "server": ("testserver", 80),
        }
    )


def _auth_request(client_ip: str) -> Request:
    """A crafted ``/v1/auth`` scope presenting ``client_ip`` as the caller's host."""
    return _dispatch_request(client_ip)


# ---------------------------------------------------------------------------
# jwt_verify: real Bearer verification + Principal attachment
# ---------------------------------------------------------------------------


def test_jwt_verify_disabled_passes_through() -> None:
    client = _probe_client(Settings())

    response = client.get("/probe")

    assert response.status_code == 200
    body = response.json()
    assert body["principal_subject"] is None
    assert body["rate_limit_checked"] is False


def test_jwt_verify_missing_header_attaches_anonymous_principal() -> None:
    settings = Settings(gateway_jwt_verify_enabled=True, gateway_jwt_signing_key=_SIGNING_KEY)
    client = _probe_client(settings)

    response = client.get("/probe")

    assert response.status_code == 200
    body = response.json()
    assert body["principal_subject"] == "anonymous"
    assert body["principal_authenticated"] is False


def test_jwt_verify_attaches_scoped_principal_from_valid_bearer_token() -> None:
    settings = Settings(gateway_jwt_verify_enabled=True, gateway_jwt_signing_key=_SIGNING_KEY)
    client = _probe_client(settings)

    response = client.get("/probe", headers=_bearer(_issue_access_token(subject_id=7)))

    assert response.status_code == 200
    body = response.json()
    assert body["principal_subject"] == "7"
    assert body["principal_authenticated"] is True
    assert body["principal_roles"] == ["patient"]


def test_jwt_verify_denies_presented_malformed_token(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.WARNING)
    client = _protected_client()

    response = client.get("/v1/me", headers=_with_trace(_bearer("not-a-jws")))

    assert response.status_code == 401
    body = response.json()
    assert body["code"] == "AUTH_UNAUTHENTICATED"
    assert body["trace_id"] == _TRACE_ID
    assert body["details"] == {}
    _assert_gateway_rejection_logged(caplog, _TRACE_ID)


def test_jwt_verify_denies_expired_token() -> None:
    client = _protected_client()
    expired = _issue_access_token(now=datetime.now(UTC) - timedelta(hours=3))

    response = client.get("/v1/me", headers=_bearer(expired))

    assert response.status_code == 401
    assert response.json()["code"] == "AUTH_UNAUTHENTICATED"


def test_jwt_verify_denies_unsigned_token() -> None:
    client = _protected_client()

    response = client.get("/v1/me", headers=_bearer(_unsigned_token()))

    assert response.status_code == 401
    assert response.json()["code"] == "AUTH_UNAUTHENTICATED"


def test_jwt_verify_denies_wrong_signing_key_token() -> None:
    client = _protected_client()
    wrong_key = _issue_access_token(key="a-different-key")

    response = client.get("/v1/me", headers=_bearer(wrong_key))

    assert response.status_code == 401
    assert response.json()["code"] == "AUTH_UNAUTHENTICATED"


def test_jwt_verify_denies_non_bearer_authorization_header() -> None:
    client = _protected_client()

    response = client.get("/v1/me", headers={"Authorization": "Basic dXNlcjpwYXNz"})

    assert response.status_code == 401
    assert response.json()["code"] == "AUTH_UNAUTHENTICATED"


def test_anonymous_denied_on_protected_route_with_401_envelope(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.WARNING)
    client = _protected_client()

    response = client.get("/v1/me", headers={"X-Request-Id": _TRACE_ID})

    assert response.status_code == 401
    body = response.json()
    assert body["code"] == "AUTH_UNAUTHENTICATED"
    assert body["message"]
    assert body["details"] == {}
    assert body["trace_id"] == _TRACE_ID
    _assert_gateway_rejection_logged(caplog, _TRACE_ID)


def test_denial_without_client_request_id_mints_trace_id(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.WARNING)
    client = _protected_client()

    response = client.get("/v1/me", headers=_bearer("not-a-jws"))

    assert response.status_code == 401
    trace_id = response.json()["trace_id"]
    assert trace_id
    _assert_gateway_rejection_logged(caplog, trace_id)


def test_blank_request_id_falls_back_to_minted_trace_id(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.WARNING)
    client = _protected_client()

    response = client.get("/v1/me", headers={**_bearer("not-a-jws"), "X-Request-Id": "   "})

    assert response.status_code == 401
    trace_id = response.json()["trace_id"]
    assert trace_id
    _assert_gateway_rejection_logged(caplog, trace_id)


def test_request_id_guard_rejects_log_unsafe_tokens() -> None:
    """#757: the client id is honoured only when it is an identifier we can store.

    The rule is the platform's own (see ``observability.trace_ids``): printable
    ASCII, no whitespace, no URL separator, at most the column's width. A value
    outside it is not echoed - a minted id is used instead.
    """
    from observability.trace_ids import is_safe_trace_id

    assert is_safe_trace_id("abc-123._")
    assert not is_safe_trace_id("")
    assert not is_safe_trace_id("a b")
    assert not is_safe_trace_id("a\nb")
    assert not is_safe_trace_id("a" * 65)
    # A separator a URL would have to escape is not an identifier.
    assert not is_safe_trace_id("abc/123")
    assert not is_safe_trace_id("abc:123")
    assert not is_safe_trace_id("abc'123")


def test_a_client_trace_id_that_is_not_storable_is_replaced_by_a_minted_one() -> None:
    """#757: an over-long id would wedge the product ledger's write.

    ``observability_product_events.trace_id`` and ``session_key`` are
    ``VARCHAR(64)``, and the product event writer does not clamp - so an id
    longer than that reaches an insert that raises on length, and the row for
    that step is never written. The gateway therefore refuses the id rather
    than storing one it cannot write.
    """
    client = _protected_client()

    response = client.get("/v1/me", headers={"X-Request-Id": "t" * 200})

    assert response.status_code == 401
    trace_id = response.json()["trace_id"]
    assert trace_id
    assert trace_id != "t" * 200
    assert len(trace_id) <= 64


# ---------------------------------------------------------------------------
# Protected route: RBAC scope resolution (patient = own record only)
# ---------------------------------------------------------------------------


def test_valid_patient_token_admitted_to_protected_route() -> None:
    client = _protected_client()

    response = client.get("/v1/me", headers=_bearer(_issue_access_token(subject_id=7)))

    assert response.status_code == 200
    assert response.json() == {
        "subject_id": "7",
        "roles": ["patient"],
        "phone": "+919876543210",
        "tier": None,
    }


def test_valid_operator_token_admitted_to_v1_me() -> None:
    client = _protected_client()

    response = client.get(
        "/v1/me", headers=_bearer(_issue_access_token(subject_id=12, scope="operator"))
    )

    assert response.status_code == 200
    assert response.json() == {
        "subject_id": "12",
        "roles": ["operator"],
        "phone": "+919876543210",
        "tier": None,
    }


def test_valid_partner_token_admitted_to_v1_me() -> None:
    client = _protected_client()

    response = client.get(
        "/v1/me", headers=_bearer(_issue_access_token(subject_id=9, scope="partner"))
    )

    assert response.status_code == 200
    assert response.json() == {
        "subject_id": "9",
        "roles": ["partner"],
        "phone": "+919876543210",
        "tier": None,
    }


def test_operator_me_response_carries_the_token_tier() -> None:
    client = _protected_client()

    response = client.get(
        "/v1/me",
        headers=_bearer(_issue_access_token(subject_id=12, scope="operator", tier="admin")),
    )

    assert response.status_code == 200
    assert response.json() == {
        "subject_id": "12",
        "roles": ["operator"],
        "phone": "+919876543210",
        "tier": "admin",
    }


def test_admin_guard_admits_an_admin_tier_operator() -> None:
    client = _admin_only_client()

    response = client.get(
        "/v1/probe/admin",
        headers=_bearer(_issue_access_token(subject_id=12, scope="operator", tier="admin")),
    )

    assert response.status_code == 200
    assert response.json() == {"subject_id": "12", "tier": "admin"}


@pytest.mark.parametrize(
    ("scope", "tier", "label"),
    [
        ("operator", "operator", "operator-tier"),
        ("operator", None, "missing-tier"),
        ("operator", "superadmin", "unknown-tier"),
        ("patient", "admin", "non-operator"),
    ],
)
def test_admin_guard_denies_with_the_shared_403_envelope(
    scope: str, tier: str | None, label: str
) -> None:
    client = _admin_only_client()

    response = client.get(
        "/v1/probe/admin",
        headers=_bearer(_issue_access_token(subject_id=12, scope=scope, tier=tier)),
    )

    assert response.status_code == 403, label
    body = response.json()
    assert body["code"] == "AUTH_INSUFFICIENT_SCOPE"
    assert body["details"] == {}


def test_authenticated_caller_without_patient_scope_denied_403(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.WARNING)
    facade = StubFacade()
    client = _patient_only_client(facade=facade)
    token = _issue_access_token(scope="superadmin")

    response = client.get("/v1/probe/patient", headers=_with_trace(_bearer(token)))

    assert response.status_code == 403
    body = response.json()
    assert body["code"] == "AUTH_INSUFFICIENT_SCOPE"
    assert body["trace_id"] == _TRACE_ID
    assert body["details"] == {}
    _assert_gateway_rejection_logged(caplog, _TRACE_ID)


def test_authenticated_403_emits_access_denial_audit_for_the_named_identity() -> None:
    facade = StubFacade()
    client = _patient_only_client(facade=facade)

    response = client.get(
        "/v1/probe/patient", headers=_bearer(_issue_access_token(scope="superadmin"))
    )

    assert response.status_code == 403
    # The gateway passes the authenticated principal's subject - the same
    # identity the token names - to the iam facade, which resolves the phone.
    assert facade.access_denials == [7]


def test_anonymous_401_stays_log_only_no_access_denial_emission(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.WARNING)
    facade = StubFacade()
    client = _protected_client(facade=facade)

    response = client.get("/v1/me", headers={"X-Request-Id": _TRACE_ID})

    assert response.status_code == 401
    assert response.json()["code"] == "AUTH_UNAUTHENTICATED"
    assert facade.access_denials == []
    _assert_gateway_rejection_logged(caplog, _TRACE_ID)


def test_presented_but_unusable_token_401_stays_log_only_no_access_denial_emission(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.WARNING)
    facade = StubFacade()
    client = _protected_client(facade=facade)

    response = client.get("/v1/me", headers=_with_trace(_bearer("not-a-jws")))

    assert response.status_code == 401
    assert facade.access_denials == []
    _assert_gateway_rejection_logged(caplog, _TRACE_ID)


def test_403_survives_an_access_denial_emit_failure(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.ERROR)
    client = _patient_only_client(facade=FailingEmitFacade())

    response = client.get(
        "/v1/probe/patient", headers=_bearer(_issue_access_token(scope="superadmin"))
    )

    assert response.status_code == 403
    assert response.json()["code"] == "AUTH_INSUFFICIENT_SCOPE"
    assert any("access_denial_emit_failed" in record.getMessage() for record in caplog.records)


def test_resolve_scope_roles_maps_known_scopes_to_singleton_role() -> None:
    assert resolve_scope_roles("patient") == ("patient",)
    assert resolve_scope_roles("partner") == ("partner",)
    assert resolve_scope_roles("operator") == ("operator",)


def test_resolve_scope_roles_unknown_scope_fails_closed() -> None:
    assert resolve_scope_roles("superadmin") == ()


# ---------------------------------------------------------------------------
# rate_limit: per-caller cap on the OTP/auth surface (NFR-SEC-004)
# ---------------------------------------------------------------------------


def test_rate_limit_disabled_passes_through() -> None:
    client = _probe_client(Settings())

    response = client.get("/probe")

    assert response.status_code == 200
    assert response.json()["rate_limit_checked"] is False


def test_rate_limit_enabled_counts_only_auth_paths() -> None:
    settings = Settings(gateway_rate_limit_enabled=True)
    client = _probe_client(settings)

    assert client.get("/v1/auth/probe").json()["rate_limit_checked"] is True
    assert client.get("/probe").json()["rate_limit_checked"] is False


def test_rate_limit_answers_429_with_retry_after_on_auth_route(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.WARNING)
    settings = Settings(
        gateway_rate_limit_enabled=True,
        gateway_rate_limit_auth_max_requests=2,
        gateway_rate_limit_auth_window_seconds=60,
    )
    app = create_app(settings=settings)
    app.state.iam_facade = StubFacade()
    client = TestClient(app)

    assert client.post("/v1/auth/register", json={"phone": "9876543210"}).status_code == 200
    assert client.post("/v1/auth/register", json={"phone": "9876543210"}).status_code == 200

    response = client.post(
        "/v1/auth/register",
        json={"phone": "9876543210"},
        headers={"X-Request-Id": _TRACE_ID},
    )

    assert response.status_code == 429
    body = response.json()
    assert body["code"] == "RATE_LIMIT_EXCEEDED"
    assert body["trace_id"] == _TRACE_ID
    assert body["details"] == {}
    assert response.headers["Retry-After"] == "60"
    _assert_gateway_rejection_logged(caplog, _TRACE_ID)


def test_rate_limit_does_not_limit_health_endpoint() -> None:
    settings = Settings(
        gateway_rate_limit_enabled=True,
        gateway_rate_limit_auth_max_requests=2,
    )
    client = _protected_client(settings)

    for _ in range(5):
        assert client.get("/health").status_code == 200


def test_garbage_token_spray_exhausts_ip_cap(
    caplog: pytest.LogCaptureFixture,
) -> None:
    """AC 2/4: unusable tokens count toward the cap and the spray hits 429.

    The limiter runs before ``jwt_verify`` (REM T8, #78), so a sprayed
    malformed Bearer is counted toward the per-client-IP bucket and then
    denied 401; once the cap is reached the next request answers 429 even
    though verification never ran.
    """
    caplog.set_level(logging.WARNING)
    settings = Settings(
        gateway_jwt_verify_enabled=True,
        gateway_jwt_signing_key=_SIGNING_KEY,
        gateway_rate_limit_enabled=True,
        gateway_rate_limit_auth_max_requests=2,
        gateway_rate_limit_auth_window_seconds=60,
    )
    app = create_app(settings=settings)
    app.state.iam_facade = StubFacade()
    client = TestClient(app)

    for _ in range(2):
        response = client.post(
            "/v1/auth/register",
            json={"phone": "9876543210"},
            headers=_with_trace(_bearer("not-a-jws")),
        )
        assert response.status_code == 401
        assert response.json()["code"] == "AUTH_UNAUTHENTICATED"

    response = client.post(
        "/v1/auth/register",
        json={"phone": "9876543210"},
        headers=_with_trace(_bearer("not-a-jws")),
    )

    assert response.status_code == 429
    body = response.json()
    assert body["code"] == "RATE_LIMIT_EXCEEDED"
    assert body["trace_id"] == _TRACE_ID
    assert body["details"] == {}
    assert response.headers["Retry-After"] == "60"
    _assert_gateway_rejection_logged(caplog, _TRACE_ID)


def test_valid_auth_flows_pass_under_rate_cap() -> None:
    """AC 4: anonymous auth flows and a valid Bearer on a protected route.

    Under the flipped order the limiter keys per client IP on the
    unauthenticated auth surface; a legit register/verify from a fresh caller
    stays under the cap, and the protected route is outside the auth prefix so
    a valid token is admitted without being counted.
    """
    settings = Settings(
        gateway_jwt_verify_enabled=True,
        gateway_jwt_signing_key=_SIGNING_KEY,
        gateway_rate_limit_enabled=True,
        gateway_rate_limit_auth_max_requests=10,
        gateway_rate_limit_auth_window_seconds=60,
    )
    app = create_app(settings=settings)
    app.state.iam_facade = StubFacade()
    client = TestClient(app)

    assert client.post("/v1/auth/register", json={"phone": "9876543210"}).status_code == 200
    assert (
        client.post("/v1/auth/verify", json={"phone": "9876543210", "otp": "123456"}).status_code
        == 200
    )
    assert (
        client.get("/v1/me", headers=_bearer(_issue_access_token(subject_id=7))).status_code == 200
    )
    assert client.get("/v1/me", headers=_bearer(_issue_access_token(subject_id=7))).json() == {
        "subject_id": "7",
        "roles": ["patient"],
        "phone": "+919876543210",
        "tier": None,
    }


def test_rate_limit_prune_keeps_bucket_dict_bounded() -> None:
    middleware = RateLimitMiddleware(app=None, enabled=True, max_requests=10, window_seconds=60)
    now = time.monotonic()
    for index in range(_MAX_TRACKED_BUCKETS + 50):
        middleware._buckets[f"ip:spray-{index}"] = (now + 60, 1)

    middleware._prune(now)

    assert len(middleware._buckets) <= _MAX_TRACKED_BUCKETS


async def test_rate_limit_keys_buckets_per_client_ip() -> None:
    """B4: two source IPs exhaust their own caps; neither 429s the other.

    ``TestClient`` always presents the single IP ``"testclient"``, so this
    drives ``RateLimitMiddleware.dispatch`` directly with crafted ``Request``
    scopes carrying different ``client.host`` values and a stub ``call_next``.
    IP A exhausting its bucket does not 429 IP B, and vice versa - the
    per-caller keying behind NFR-SEC-004 ingress abuse protection.
    """
    middleware = RateLimitMiddleware(app=None, enabled=True, max_requests=2, window_seconds=60)

    async def stub_call_next(request: Request) -> Response:
        return Response(status_code=200)

    ip_a = _auth_request("1.2.3.4")
    ip_b = _auth_request("5.6.7.8")

    assert (await middleware.dispatch(ip_a, stub_call_next)).status_code == 200
    assert (await middleware.dispatch(ip_a, stub_call_next)).status_code == 200
    assert (await middleware.dispatch(ip_a, stub_call_next)).status_code == 429

    assert (await middleware.dispatch(ip_b, stub_call_next)).status_code == 200
    assert (await middleware.dispatch(ip_b, stub_call_next)).status_code == 200
    assert (await middleware.dispatch(ip_b, stub_call_next)).status_code == 429

    assert (await middleware.dispatch(ip_a, stub_call_next)).status_code == 429


async def test_rate_limit_counts_intake_write_surface_only() -> None:
    """PS-05 AC1: the intake media-and-row-writing surfaces count toward their own cap.

    The widened scope covers exactly the media-and-row-writing surfaces -
    ``upload-media`` (patient), the doctor-scoped ``upload-doctor-media``
    (#481), ``submit``, the ``{intake_id}/pick-doctor`` shape (#443), and the
    ``{intake_id}/re-record`` shape - each counted into the intake surface's
    own per-IP bucket. Reading an intake back (detail, pre-summary, clip
    playback) is never counted and never capped.
    """
    middleware = RateLimitMiddleware(app=None, enabled=True, max_requests=5, window_seconds=60)

    async def stub_call_next(request: Request) -> Response:
        return Response(status_code=200)

    for path in (
        "/v1/intake/submit",
        "/v1/intake/upload-media",
        "/v1/intake/upload-doctor-media",
        "/v1/intake/42/pick-doctor",
        "/v1/intake/42/re-record",
    ):
        assert (
            await middleware.dispatch(_dispatch_request("9.9.9.9", path=path), stub_call_next)
        ).status_code == 200

    response = await middleware.dispatch(
        _dispatch_request("9.9.9.9", path="/v1/intake/submit"), stub_call_next
    )
    assert response.status_code == 429
    assert response.headers["Retry-After"] == "60"

    for path in (
        "/v1/intake/42",
        "/v1/intake/42/pick-doctor-some-other-get",
        "/v1/intake/42/pre-summary",
        "/v1/intake/42/media/11",
        "/probe",
    ):
        assert (
            await middleware.dispatch(
                _dispatch_request("9.9.9.9", path=path, method="GET"), stub_call_next
            )
        ).status_code == 200


async def test_rate_limit_counts_profile_photo_uploads_only() -> None:
    """US-20: both profile-photo UPLOAD routes count on the media-write tier.

    ``PUT /v1/me/photo`` and ``PUT /v1/doctor/profile/photo`` each push a
    multi-MB binary body into object storage - the same abuse target as the
    intake uploads, so they share that tier. The photo ``GET`` (a read, on the
    very same path) and the DELETE (a stored-key write, not a media body) stay
    uncapped, exactly like the intake read shapes.
    """
    middleware = RateLimitMiddleware(app=None, enabled=True, max_requests=3, window_seconds=60)

    async def stub_call_next(request: Request) -> Response:
        return Response(status_code=200)

    for path in (
        "/v1/me/photo",
        "/v1/doctor/profile/photo",
        "/v1/me/photo",
    ):
        assert (
            await middleware.dispatch(
                _dispatch_request("8.8.8.8", path=path, method="PUT"), stub_call_next
            )
        ).status_code == 200

    for path in ("/v1/me/photo", "/v1/doctor/profile/photo"):
        response = await middleware.dispatch(
            _dispatch_request("8.8.8.8", path=path, method="PUT"), stub_call_next
        )
        assert response.status_code == 429
        assert response.headers["Retry-After"] == "60"

    # A fresh caller still has its own budget, and the read/remove shapes on the
    # same paths are never counted.
    for method, path in (
        ("GET", "/v1/me/photo"),
        ("DELETE", "/v1/me/photo"),
        ("GET", "/v1/doctor/profile/photo"),
        ("DELETE", "/v1/doctor/profile/photo"),
    ):
        for _ in range(5):
            assert (
                await middleware.dispatch(
                    _dispatch_request("7.7.7.7", path=path, method=method), stub_call_next
                )
            ).status_code == 200


async def test_rate_limit_intake_and_auth_are_independent_tiers() -> None:
    """PS-05: the intake surface keeps its OWN strict tier, independent of auth.

    Each surface owns a separate per-IP bucket, so exhausting the intake tier
    leaves the auth tier untouched (and vice versa) - ``"auth-only limiting
    semantics still hold"``: a patient's upload burst can never lock them out
    of their own OTP/verify flow.
    """
    middleware = RateLimitMiddleware(app=None, enabled=True, max_requests=2, window_seconds=60)

    async def stub_call_next(request: Request) -> Response:
        return Response(status_code=200)

    ip = "1.2.3.4"
    auth_path = "/v1/auth/register"

    # Exhaust the auth tier: the third auth request 429s...
    assert (
        await middleware.dispatch(_dispatch_request(ip, path=auth_path), stub_call_next)
    ).status_code == 200
    assert (
        await middleware.dispatch(_dispatch_request(ip, path=auth_path), stub_call_next)
    ).status_code == 200
    assert (
        await middleware.dispatch(_dispatch_request(ip, path=auth_path), stub_call_next)
    ).status_code == 429

    # ...but the intake tier is still fresh, so an intake write answers 200.
    response = await middleware.dispatch(
        _dispatch_request(ip, path="/v1/intake/submit"), stub_call_next
    )
    assert response.status_code == 200

    # Exhaust the intake tier independently; the auth tier stays unchanged.
    intake_probe = "/v1/intake/upload-media"
    assert (
        await middleware.dispatch(_dispatch_request(ip, path=intake_probe), stub_call_next)
    ).status_code == 200
    assert (
        await middleware.dispatch(_dispatch_request(ip, path=intake_probe), stub_call_next)
    ).status_code == 429

    # A separate caller still has both tiers at their own budgets.
    assert (
        await middleware.dispatch(_dispatch_request("5.6.7.8", path=auth_path), stub_call_next)
    ).status_code == 200
    assert (
        await middleware.dispatch(
            _dispatch_request("5.6.7.8", path="/v1/intake/submit"), stub_call_next
        )
    ).status_code == 200


# ---------------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------------


def test_settings_default_to_gateway_disabled() -> None:
    settings = Settings()

    assert settings.gateway_jwt_verify_enabled is False
    assert settings.gateway_rate_limit_enabled is False
    assert not hasattr(settings, "gateway_jwt_test_header")
    assert settings.gateway_rate_limit_auth_max_requests == 10
    assert settings.gateway_rate_limit_auth_window_seconds == 60


def test_settings_read_gateway_flags_from_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GATEWAY_JWT_VERIFY_ENABLED", "true")
    monkeypatch.setenv("GATEWAY_JWT_SIGNING_KEY", "env-signing-key")
    monkeypatch.setenv("GATEWAY_RATE_LIMIT_ENABLED", "1")
    monkeypatch.setenv("GATEWAY_RATE_LIMIT_AUTH_MAX_REQUESTS", "25")
    monkeypatch.setenv("GATEWAY_RATE_LIMIT_AUTH_WINDOW_SECONDS", "120")

    settings = get_settings()

    assert settings.gateway_jwt_verify_enabled is True
    assert settings.gateway_jwt_signing_key == "env-signing-key"
    assert settings.gateway_rate_limit_enabled is True
    assert settings.gateway_rate_limit_auth_max_requests == 25
    assert settings.gateway_rate_limit_auth_window_seconds == 120


_GUARD_ERROR = "requires GATEWAY_JWT_SIGNING_KEY"


def test_settings_guard_refuses_jwt_verify_without_signing_key() -> None:
    with pytest.raises(ValueError, match=_GUARD_ERROR):
        Settings(gateway_jwt_verify_enabled=True)


def test_settings_guard_allows_jwt_verify_with_signing_key() -> None:
    settings = Settings(gateway_jwt_verify_enabled=True, gateway_jwt_signing_key=_SIGNING_KEY)

    assert settings.gateway_jwt_verify_enabled is True


def test_settings_load_refuses_jwt_verify_without_signing_key(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("GATEWAY_JWT_VERIFY_ENABLED", "true")
    monkeypatch.delenv("GATEWAY_JWT_SIGNING_KEY", raising=False)

    with pytest.raises(ValueError, match=_GUARD_ERROR):
        get_settings()


def test_settings_disabled_jwt_verify_needs_no_signing_key() -> None:
    settings = Settings(gateway_jwt_verify_enabled=False)

    assert settings.gateway_jwt_verify_enabled is False


def test_settings_guard_refuses_non_positive_rate_limit_settings() -> None:
    with pytest.raises(ValueError, match="gateway_rate_limit_auth_max_requests must be positive"):
        Settings(gateway_rate_limit_auth_max_requests=0)
    with pytest.raises(ValueError, match="gateway_rate_limit_auth_window_seconds must be positive"):
        Settings(gateway_rate_limit_auth_window_seconds=0)


# ---------------------------------------------------------------------------
# Phase 6 directory config knobs (#324): DIRECTORY_MAX_RESULTS is new and
# operator-discoverable at boot; REDIS_DIRECTORY_TTL_SECONDS is documented.
# ---------------------------------------------------------------------------

_ENV_EXAMPLE = Path(__file__).resolve().parents[2] / ".env.example"


def test_settings_directory_max_results_defaults_to_50() -> None:
    assert Settings().directory_max_results == 50


def test_settings_directory_max_results_parses_from_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DIRECTORY_MAX_RESULTS", "100")

    settings = get_settings()

    assert settings.directory_max_results == 100


def test_settings_directory_max_results_refuses_non_positive(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DIRECTORY_MAX_RESULTS", "0")

    with pytest.raises(ValueError, match="directory_max_results must be positive"):
        get_settings()


def test_settings_directory_max_results_refuses_invalid_int(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DIRECTORY_MAX_RESULTS", "not-a-number")

    with pytest.raises(ValueError):
        get_settings()


# ---------------------------------------------------------------------------
# Phase 7 intake-media Supabase backend config (ticket #385)
# ---------------------------------------------------------------------------


def test_settings_intake_media_backend_defaults_to_local() -> None:
    settings = Settings()

    assert settings.intake_media_backend == "local"
    assert settings.supabase_url == ""
    assert settings.supabase_service_role_key == ""


def test_settings_intake_media_backend_reads_from_environment(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("INTAKE_MEDIA_BACKEND", "supabase")
    monkeypatch.setenv("SUPABASE_URL", "https://abc.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "sb-test-key")

    settings = get_settings()

    assert settings.intake_media_backend == "supabase"
    assert settings.supabase_url == "https://abc.supabase.co"
    assert settings.supabase_service_role_key == "sb-test-key"


def test_settings_supabase_backend_requires_url_and_service_role_key() -> None:
    with pytest.raises(ValueError, match="SUPABASE_URL"):
        Settings(intake_media_backend="supabase")
    with pytest.raises(ValueError, match="SUPABASE_SERVICE_ROLE_KEY"):
        Settings(
            intake_media_backend="supabase",
            supabase_url="https://abc.supabase.co",
        )


def test_settings_rejects_unknown_intake_media_backend() -> None:
    with pytest.raises(ValueError, match="unsupported intake_media_backend"):
        Settings(intake_media_backend="s3")


def test_settings_supabase_backend_needs_url_env_too(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("INTAKE_MEDIA_BACKEND", "supabase")
    monkeypatch.delenv("SUPABASE_URL", raising=False)

    with pytest.raises(ValueError, match="SUPABASE_URL"):
        get_settings()


def test_settings_dispatcher_in_process_defaults_off() -> None:
    settings = Settings()

    assert settings.dispatcher_in_process_enabled is False


def test_settings_dispatcher_in_process_reads_from_environment(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DISPATCHER_MODE", "inprocess")
    monkeypatch.setenv("DISPATCHER_IN_PROCESS_ENABLED", "true")

    settings = get_settings()

    assert settings.dispatcher_in_process_enabled is True


def test_settings_dispatcher_in_process_alias_forces_inprocess_mode() -> None:
    settings = Settings(dispatcher_in_process_enabled=True)

    assert settings.dispatcher_mode == "inprocess"
    assert settings.dispatcher_runs_in_process is True


def test_settings_dispatcher_in_process_alias_rejects_explicit_conflict() -> None:
    with pytest.raises(ValueError, match="DISPATCHER_IN_PROCESS_ENABLED"):
        Settings(dispatcher_in_process_enabled=True, dispatcher_mode="coordinated")


def test_settings_ai_async_flags_default_off() -> None:
    settings = Settings()

    assert settings.ai_async_enabled is False
    assert settings.ai_queue_worker_enabled is False


def test_settings_ai_async_requires_standalone_or_coordinated_mode() -> None:
    with pytest.raises(ValueError, match="AI_ASYNC_ENABLED"):
        Settings(ai_async_enabled=True, dispatcher_mode="inprocess")


def test_settings_ai_async_requires_mode_standalone_or_coordinated() -> None:
    with pytest.raises(ValueError, match="DISPATCHER_MODE"):
        Settings(ai_async_enabled=True, dispatcher_mode="inprocess")


def test_settings_ai_async_requires_inprocess_dispatcher_off() -> None:
    with pytest.raises(ValueError, match="DISPATCHER_IN_PROCESS_ENABLED"):
        Settings(
            ai_async_enabled=True,
            dispatcher_mode="standalone",
            dispatcher_in_process_enabled=True,
        )


def test_settings_ai_queue_worker_requires_ai_async() -> None:
    with pytest.raises(ValueError, match="AI_QUEUE_WORKER_ENABLED"):
        Settings(ai_queue_worker_enabled=True)


def test_settings_ai_async_valid_combinations() -> None:
    settings = Settings(
        ai_async_enabled=True,
        dispatcher_mode="standalone",
        dispatcher_in_process_enabled=False,
    )
    assert settings.ai_async_enabled is True

    settings = Settings(
        ai_async_enabled=True,
        dispatcher_mode="coordinated",
        dispatcher_in_process_enabled=False,
        ai_queue_worker_enabled=True,
    )
    assert settings.ai_queue_worker_enabled is True


def test_settings_ai_async_flags_read_from_environment(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DISPATCHER_MODE", "standalone")
    monkeypatch.setenv("DISPATCHER_IN_PROCESS_ENABLED", "false")
    monkeypatch.setenv("AI_ASYNC_ENABLED", "true")
    monkeypatch.setenv("AI_QUEUE_WORKER_ENABLED", "true")

    settings = get_settings()

    assert settings.ai_async_enabled is True
    assert settings.ai_queue_worker_enabled is True


def test_settings_local_backend_needs_no_supabase_env(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_SERVICE_ROLE_KEY", raising=False)

    settings = Settings(intake_media_backend="local")

    assert settings.intake_media_backend == "local"


# ---------------------------------------------------------------------------
# profile-media config (profiles batch #529, ADR-0020, ticket #532)
# ---------------------------------------------------------------------------


def test_settings_profile_media_backend_defaults_to_local() -> None:
    settings = Settings()

    assert settings.profile_media_backend == "local"
    assert settings.profile_media_root == "var/profile-media"
    assert settings.profile_media_key == ""
    assert settings.profile_media_max_attempts == 3
    assert settings.profile_media_backoff_seconds == 0.5
    assert settings.profile_media_jitter_fraction == 0.25
    assert settings.profile_media_circuit_breaker_threshold == 5
    assert settings.profile_media_circuit_breaker_cooldown_seconds == 30.0
    assert settings.profile_media_timeout_seconds == 30.0
    assert settings.profile_media_max_upload_bytes == 5 * 1024 * 1024


def test_settings_profile_media_backend_reads_from_environment(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("APP_ENVIRONMENT", "test")
    monkeypatch.setenv("PROFILE_MEDIA_BACKEND", "supabase")
    monkeypatch.setenv("PROFILE_MEDIA_ROOT", "var/uploaded-photos")
    monkeypatch.setenv("PROFILE_MEDIA_KEY", base64.b64encode(bytes(range(32))).decode())
    monkeypatch.setenv("PROFILE_MEDIA_MAX_ATTEMPTS", "4")
    monkeypatch.setenv("PROFILE_MEDIA_BACKOFF_SECONDS", "0.75")
    monkeypatch.setenv("PROFILE_MEDIA_JITTER_FRACTION", "0.4")
    monkeypatch.setenv("PROFILE_MEDIA_CIRCUIT_BREAKER_THRESHOLD", "6")
    monkeypatch.setenv("PROFILE_MEDIA_CIRCUIT_BREAKER_COOLDOWN_SECONDS", "45.5")
    monkeypatch.setenv("PROFILE_MEDIA_TIMEOUT_SECONDS", "12.5")
    monkeypatch.setenv("PROFILE_MEDIA_MAX_UPLOAD_BYTES", "4194304")
    monkeypatch.setenv("SUPABASE_URL", "https://abc.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "sb-test-key")

    settings = get_settings()

    assert settings.profile_media_backend == "supabase"
    assert settings.profile_media_root == "var/uploaded-photos"
    assert settings.profile_media_key == base64.b64encode(bytes(range(32))).decode()
    assert settings.profile_media_max_attempts == 4
    assert settings.profile_media_backoff_seconds == 0.75
    assert settings.profile_media_jitter_fraction == 0.4
    assert settings.profile_media_circuit_breaker_threshold == 6
    assert settings.profile_media_circuit_breaker_cooldown_seconds == 45.5
    assert settings.profile_media_timeout_seconds == 12.5
    assert settings.profile_media_max_upload_bytes == 4194304
    assert settings.supabase_url == "https://abc.supabase.co"
    assert settings.supabase_service_role_key == "sb-test-key"


def test_settings_profile_media_supabase_requires_url_and_service_role_key() -> None:
    with pytest.raises(ValueError, match="SUPABASE_URL"):
        Settings(profile_media_backend="supabase")
    with pytest.raises(ValueError, match="SUPABASE_SERVICE_ROLE_KEY"):
        Settings(
            profile_media_backend="supabase",
            supabase_url="https://abc.supabase.co",
        )


def test_settings_rejects_unknown_profile_media_backend() -> None:
    with pytest.raises(ValueError, match="unsupported profile_media_backend"):
        Settings(profile_media_backend="s3")


def test_settings_profile_media_supabase_needs_url_env_too(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("INTAKE_MEDIA_BACKEND", "local")
    monkeypatch.setenv("PROFILE_MEDIA_BACKEND", "supabase")
    monkeypatch.delenv("SUPABASE_URL", raising=False)

    with pytest.raises(ValueError, match="SUPABASE_URL"):
        get_settings()


def test_settings_profile_media_local_backend_needs_no_supabase_env() -> None:
    settings = Settings(profile_media_backend="local")

    assert settings.profile_media_backend == "local"


@pytest.mark.parametrize(
    ("field", "value", "message"),
    [
        ("profile_media_max_attempts", 0, "profile_media_max_attempts must be positive"),
        (
            "profile_media_backoff_seconds",
            0.0,
            "profile_media_backoff_seconds must be finite and positive",
        ),
        (
            "profile_media_backoff_seconds",
            float("nan"),
            "profile_media_backoff_seconds must be finite and positive",
        ),
        (
            "profile_media_jitter_fraction",
            1.0,
            "profile_media_jitter_fraction must be finite and between 0 inclusive and 1 exclusive",
        ),
        (
            "profile_media_circuit_breaker_threshold",
            0,
            "profile_media_circuit_breaker_threshold must be positive",
        ),
        (
            "profile_media_circuit_breaker_cooldown_seconds",
            0.0,
            "profile_media_circuit_breaker_cooldown_seconds must be finite and positive",
        ),
        (
            "profile_media_circuit_breaker_cooldown_seconds",
            float("inf"),
            "profile_media_circuit_breaker_cooldown_seconds must be finite and positive",
        ),
        (
            "profile_media_timeout_seconds",
            0.0,
            "profile_media_timeout_seconds must be finite and positive",
        ),
        (
            "profile_media_timeout_seconds",
            float("nan"),
            "profile_media_timeout_seconds must be finite and positive",
        ),
        (
            "profile_media_max_upload_bytes",
            0,
            "profile_media_max_upload_bytes must be positive",
        ),
    ],
)
def test_settings_rejects_invalid_profile_media_retry_policy(
    field: str,
    value: float,
    message: str,
) -> None:
    with pytest.raises(ValueError, match=message):
        Settings(**{field: value})


def _env_example_text() -> str:
    return _ENV_EXAMPLE.read_text(encoding="utf-8")


def test_env_example_documents_every_phase6_directory_variable() -> None:
    text = _env_example_text()
    # Every Phase 6 settings variable must be discoverable at boot: the two
    # directory knobs (#324) and the credential-expiry sweep cadence (#315).
    assert "DIRECTORY_MAX_RESULTS=50" in text
    assert "REDIS_DIRECTORY_TTL_SECONDS=300" in text
    assert "PARTNER_CREDENTIAL_SWEEP_CRON=" in text


def test_env_example_documents_intake_media_supabase_switch() -> None:
    text = _env_example_text()
    # The intake-media backend switch (#385) must be documented with both
    # backends and the three new env vars so the config is discoverable at boot.
    assert "INTAKE_MEDIA_BACKEND=" in text
    assert "SUPABASE_URL=" in text
    assert "SUPABASE_SERVICE_ROLE_KEY=" in text


def test_env_example_documents_profile_media_supabase_switch() -> None:
    text = _env_example_text()
    # The profile-media backend switch (ADR-0020, #532) must be documented with
    # both backends and the three env vars so the config is discoverable at boot.
    assert "PROFILE_MEDIA_BACKEND=" in text
    assert "PROFILE_MEDIA_ROOT=" in text
    assert "PROFILE_MEDIA_KEY=" in text
    assert "PROFILE_MEDIA_MAX_ATTEMPTS=" in text
    assert "PROFILE_MEDIA_BACKOFF_SECONDS=" in text
    assert "PROFILE_MEDIA_JITTER_FRACTION=" in text
    assert "PROFILE_MEDIA_CIRCUIT_BREAKER_THRESHOLD=" in text
    assert "PROFILE_MEDIA_CIRCUIT_BREAKER_COOLDOWN_SECONDS=" in text
    assert "PROFILE_MEDIA_TIMEOUT_SECONDS=" in text
    assert "PROFILE_MEDIA_MAX_UPLOAD_BYTES=" in text


def test_env_example_redis_directory_ttl_comments_the_default() -> None:
    text = _env_example_text()
    # The 300 default must be called out in a comment so the knob is discoverable.
    assert "default 300" in text


# ---------------------------------------------------------------------------
# Deploy manifest media wiring (#555): the committed ``render.yaml`` must point
# the profile-media store at the durable private bucket and must declare both
# media encryption keys as dashboard-managed secrets.
# ---------------------------------------------------------------------------

_RENDER_MANIFEST = Path(__file__).resolve().parents[2] / "render.yaml"


def _render_env_var_entry(key: str) -> str:
    """Return the ``envVars`` entry declaring ``key`` in the committed manifest.

    Only the entry's own deeper-indented lines are collected, so a comment block
    written at the list indent for the *next* entry cannot leak into this one.
    The manifest declares a single service, so the first matching entry is the
    deployed web service's own.
    """
    lines = _RENDER_MANIFEST.read_text(encoding="utf-8").splitlines()
    for index, line in enumerate(lines):
        if line.strip() != f"- key: {key}":
            continue
        key_indent = len(line) - len(line.lstrip())
        entry = [line]
        for follower in lines[index + 1 :]:
            indent = len(follower) - len(follower.lstrip())
            if not follower.strip() or indent <= key_indent:
                break
            entry.append(follower)
        return "\n".join(entry)
    raise AssertionError(f"{key} is not declared in {_RENDER_MANIFEST.name}")


@pytest.mark.parametrize("key", ["INTAKE_MEDIA_BACKEND", "PROFILE_MEDIA_BACKEND"])
def test_render_manifest_points_media_stores_at_the_durable_backing(key: str) -> None:
    """#555: both media stores must be wired to the private Supabase bucket.

    The stores default to local disk, so on the deployed service every upload
    wrote ciphertext to Render's ephemeral disk and was wiped on redeploy while
    the profile row still claimed a photo existed. Both entries are asserted
    identically because they are the same declaration: a blueprint-managed
    ``value`` (not a dashboard secret), and never a half-wired ``sync: false``.
    """
    entry = _render_env_var_entry(key)
    assert "value: supabase" in entry
    assert "sync:" not in entry


@pytest.mark.parametrize("key", ["PROFILE_MEDIA_KEY", "INTAKE_MEDIA_KEY"])
def test_render_manifest_declares_media_keys_as_unsynced_secrets(key: str) -> None:
    """#555: both media encryption keys must be declared as unsynced secrets.

    With no key set, BOTH stores derive an ephemeral per-process AES key, so
    every restart mints a new one and all previously stored ciphertext becomes
    permanently undecryptable - silently, with no error anywhere. Declaring each
    key ``sync: false`` (never a value in the repo) is what forces an operator
    to set it on the deployed service.
    """
    entry = _render_env_var_entry(key)
    assert "sync: false" in entry
    assert "value:" not in entry


# ---------------------------------------------------------------------------
# Principal contract (unchanged from PHASE-1 T7b, #29)
# ---------------------------------------------------------------------------


def test_principal_is_a_typed_model() -> None:
    principal = Principal.for_subject("7", "patient")

    assert isinstance(principal, Principal)
    assert principal.subject_id == "7"
    assert principal.roles == ("patient",)
    assert principal.is_authenticated is True


def test_anonymous_principal_is_unauthenticated() -> None:
    principal = Principal.anonymous()

    assert principal.subject_id == "anonymous"
    assert principal.roles == ()
    assert principal.is_authenticated is False
