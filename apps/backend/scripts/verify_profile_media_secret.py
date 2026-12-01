"""#986: fail-fast gate for the consolidated profile-media secrets.

The Cloud Run revision binds ``APP_SECRETS_JSON`` as a Secret Manager secret,
not as plain env values. This gate runs before traffic is shifted and asserts
that the blob carries a usable AES-256 profile-media key and a Supabase
service-role key. It prints key names, presence, lengths and PHI-free
fingerprints only, never secret values.
"""

from __future__ import annotations

import base64
import binascii
import os
import sys

from app.config import parse_secret_blob
from modules.profile_media.facade import profile_media_key_fingerprint, secret_fingerprint

_REQUIRED_SECRETS = ("profile_media_key", "supabase_service_role_key")


def _load_blob(raw: str | None) -> dict[str, str]:
    if not raw or not raw.strip():
        raise ValueError("APP_SECRETS_JSON is required in production")
    return parse_secret_blob(raw)


def verify(raw: str | None) -> list[str]:
    """Validate the blob and return one PHI-free report line per required key."""
    blob = _load_blob(raw)
    report: list[str] = []

    media_key = blob.get("profile_media_key", "")
    service_role_key = blob.get("supabase_service_role_key", "")
    if not media_key.strip():
        raise ValueError("APP_SECRETS_JSON['profile_media_key'] is empty")
    if not service_role_key.strip():
        raise ValueError("APP_SECRETS_JSON['supabase_service_role_key'] is empty")
    try:
        key_bytes = base64.b64decode(media_key.strip(), validate=True)
    except (ValueError, binascii.Error) as exc:
        raise ValueError("APP_SECRETS_JSON['profile_media_key'] is not valid base64") from exc
    if len(key_bytes) != 32:
        raise ValueError(
            "APP_SECRETS_JSON['profile_media_key'] is not a base64-encoded 32-byte AES-256 key"
        )

    for name in _REQUIRED_SECRETS:
        value = blob[name]
        fingerprint = (
            profile_media_key_fingerprint(value)
            if name == "profile_media_key"
            else secret_fingerprint(value)
        )
        report.append(f"{name} present=true length={len(value)} fingerprint={fingerprint}")
    return report


def main() -> int:
    try:
        for line in verify(os.environ.get("APP_SECRETS_JSON")):
            print(line)
    except ValueError as exc:
        print(f"profile media secret gate failed: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
