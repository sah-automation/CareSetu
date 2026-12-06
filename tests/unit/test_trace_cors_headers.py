from __future__ import annotations

from fastapi.middleware.cors import CORSMiddleware

from app.config import Settings
from app.main import create_app


def test_cors_exposes_trace_id_header() -> None:
    app = create_app(Settings(cors_allowed_origins=("https://app.example.test",)))

    cors = next(m for m in app.user_middleware if m.cls is CORSMiddleware)
    assert "x-trace-id" in [h.lower() for h in cors.kwargs["expose_headers"]]
