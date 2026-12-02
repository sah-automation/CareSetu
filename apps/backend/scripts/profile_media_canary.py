"""#986: synthetic profile-media save/read/delete canary for Cloud Run deploy.

Runs against the same private Supabase Storage bucket and AES key as the
deployed backend, through the :mod:`profile_media` port. The payload is a fixed
non-PHI marker and its object key is never printed. The deploy job must pass
this gate before shifting traffic to the candidate revision.
"""

from __future__ import annotations

import asyncio
import os
import sys

from app.config import (
    DEFAULT_PROFILE_MEDIA_BACKOFF_SECONDS,
    DEFAULT_PROFILE_MEDIA_CIRCUIT_BREAKER_COOLDOWN_SECONDS,
    DEFAULT_PROFILE_MEDIA_CIRCUIT_BREAKER_THRESHOLD,
    DEFAULT_PROFILE_MEDIA_JITTER_FRACTION,
    DEFAULT_PROFILE_MEDIA_MAX_ATTEMPTS,
    DEFAULT_PROFILE_MEDIA_TIMEOUT_SECONDS,
    parse_secret_blob,
)
from modules.profile_media.facade import (
    DOCTOR_PREFIX,
    MEDIA_BUCKET,
    ProfileMediaRetryPolicy,
    build_profile_media_store,
    profile_media_key_fingerprint,
)

_CANARY_BYTES = b"care-setu-profile-media-canary-v1"


async def _canary(b64_key: str, service_role_key: str, supabase_url: str) -> None:
    store = build_profile_media_store(
        root="var/profile-media",
        b64_key=b64_key,
        backend="supabase",
        supabase_url=supabase_url,
        supabase_service_role_key=service_role_key,
        retry_policy=ProfileMediaRetryPolicy(
            max_attempts=DEFAULT_PROFILE_MEDIA_MAX_ATTEMPTS,
            backoff_seconds=DEFAULT_PROFILE_MEDIA_BACKOFF_SECONDS,
            jitter_fraction=DEFAULT_PROFILE_MEDIA_JITTER_FRACTION,
            circuit_breaker_threshold=DEFAULT_PROFILE_MEDIA_CIRCUIT_BREAKER_THRESHOLD,
            circuit_breaker_cooldown_seconds=(
                DEFAULT_PROFILE_MEDIA_CIRCUIT_BREAKER_COOLDOWN_SECONDS
            ),
        ),
        timeout_seconds=DEFAULT_PROFILE_MEDIA_TIMEOUT_SECONDS,
    )
    try:
        object_key = await store.save(data=_CANARY_BYTES, subject_id=0, prefix=DOCTOR_PREFIX)
        try:
            data = await store.read(object_key=object_key)
        finally:
            await store.delete(object_key=object_key)
    finally:
        await store.close()
    if data != _CANARY_BYTES:
        raise ValueError("profile media canary read did not match the synthetic payload")


def main() -> int:
    raw_blob = os.environ.get("APP_SECRETS_JSON")
    supabase_url = os.environ.get("SUPABASE_URL", "").strip()
    if not raw_blob or not raw_blob.strip():
        print("profile media canary failed: APP_SECRETS_JSON is required", file=sys.stderr)
        return 1
    if not supabase_url:
        print("profile media canary failed: SUPABASE_URL is required", file=sys.stderr)
        return 1
    try:
        blob = parse_secret_blob(raw_blob)
        key = blob.get("profile_media_key", "")
        service_role_key = blob.get("supabase_service_role_key", "")
        asyncio.run(_canary(key, service_role_key, supabase_url))
    except Exception as exc:
        print(f"profile media canary failed: {type(exc).__name__}", file=sys.stderr)
        return 1
    print(
        "profile media canary passed "
        f"backend=supabase bucket={MEDIA_BUCKET} "
        f"media_key_fingerprint={profile_media_key_fingerprint(key)}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
