"""MOD-001: domain errors for the ``iam`` module (coding-standards §3).

Phase 1 carries the module base error only; the hierarchy grows
with the tickets that introduce real validation.
"""

from __future__ import annotations


class IamError(Exception):
    """Base error for the iam module."""


class InvalidPhoneError(IamError):
    """A phone number failed +91 E.164 normalization (spec #51 §2.2).

    Raised by ``register_patient`` when the caller's number cannot be
    normalized server-side to the launch-scope Indian form; the message is a
    clear, human-safe validation error for the gateway envelope.
    """


class SmsDeliveryError(IamError):
    """An EXT-001 SMS delivery failed after the retry budget was exhausted.

    Raised by the provider adapter only; the mock never raises. The message is
    safe for logs - it never carries the OTP, the API key, or the raw payload.
    ``retries_exhausted`` distinguishes the retry-exhaustion failure (True)
    from a rejection or response-shape failure the provider gives up on without
    retrying (False); the delivery-failure audit event (PHASE-2 REM T5, #81)
    fires only for the former.
    """

    def __init__(self, message: str, *, retries_exhausted: bool = True) -> None:
        super().__init__(message)
        self.retries_exhausted = retries_exhausted


class SessionIssuanceError(IamError):
    """``issue_session`` refused: the identity cannot hold a patient session.

    Raised when the phone is unknown, the identity is not Active (unverified
    or Suspended), or the active patient role grant is missing - states the
    caller must resolve (register, verify the OTP, or await the role grant)
    before a session can be minted (spec #51 §2.5, ticket #57). The message
    is human-safe and names the missing precondition.
    """


class OperatorMfaError(SessionIssuanceError):
    """``issue_operator_session`` refused on the MFA second factor (S9, #262).

    Raised when the operator-scoped session cannot be minted because the
    second factor is absent (MFA not yet verified, no enrolled TOTP secret) or
    bad (the presented RFC-6238 code failed verification). This is an
    authentication failure - distinct from the identity-state refusals a
    ``SessionIssuanceError`` describes - so the edge answers it 401 rather
    than 409. It subclasses ``SessionIssuanceError`` so existing caller code
    that catches the wide type still works.
    """


class InvalidOperatorCodeError(SessionIssuanceError):
    """The presented TOTP code failed verification (#295).

    Raised when the operator submits a wrong RFC-6238 code. Distinct from
    ``OperatorMfaError`` (MFA enrollment or secret missing) so the gateway
    answers it with ``INVALID_OPERATOR_CODE`` rather than
    ``SESSION_MFA_REQUIRED``. Subclasses ``SessionIssuanceError`` so
    existing broad catches still work.
    """


class OperatorMfaLockedError(OperatorMfaError):
    """Operator TOTP login is locked after too many wrong codes (#778).

    The refusal carries the whole seconds left on the lock so the edge can
    answer 429 with ``Retry-After``. It subclasses ``OperatorMfaError`` so
    broad MFA catches still recognise it as an authentication refusal.
    """

    def __init__(self, message: str, *, remaining_seconds: int) -> None:
        super().__init__(message)
        self.remaining_seconds = remaining_seconds


class InvalidAccessTokenError(IamError):
    """Base for an access token the gateway must reject (spec #51 §2.5).

    One subclass per rejection reason - expired, malformed, or wrong
    signature - so the gateway denies every rejection with a single 401 while
    logs keep the distinguishing cause (ticket #57).
    """


class AccessTokenExpiredError(InvalidAccessTokenError):
    """The token's ``exp`` has passed; the session window is over."""


class AccessTokenMalformedError(InvalidAccessTokenError):
    """The token envelope, header, or claims are structurally invalid."""


class AccessTokenSignatureError(InvalidAccessTokenError):
    """The token is signed with the wrong key or an unsupported algorithm."""


class InvalidRefreshTokenError(IamError):
    """Base for a refresh token the session service must reject (spec #51 §2.5).

    One subclass per rejection reason - unknown, revoked (reuse), or expired -
    so the caller can tell a compromised-session signal from the ordinary end
    of the sliding window (ticket #58).
    """


class RefreshTokenUnknownError(InvalidRefreshTokenError):
    """No stored session matches the presented opaque token.

    Covers a never-issued token and a token that was never stored; the message
    is human-safe and never echoes the token itself.
    """


class RefreshTokenRevokedError(InvalidRefreshTokenError):
    """The token belongs to a dead session.

    Two distinct paths raise it. A replay - the token was consumed by an
    earlier refresh (rotation) - is a compromise signal: the session service
    writes ``patient.auth_failed`` in the same transaction and surfaces this
    error only after that audit row is committed. An identity that no longer
    exists, is ``Suspended``, or holds no active patient grant raises the same
    error without an audit row: nothing was attempted, the guard simply
    refuses to rotate.
    """


class RefreshTokenExpiredError(InvalidRefreshTokenError):
    """The ~30-day sliding refresh window has closed; the patient must re-auth."""


class ProfilePhotoValidationError(IamError):
    """A profile-photo upload failed the content-type or size contract (US-20, #533).

    Raised by ``save_patient_photo`` when the photo is not a JPEG/PNG/WebP
    (GIF and every other type are refused) or exceeds the 5MB ceiling. The
    message is the human-safe validation reason the 422 envelope answers.
    """


class PatientProfileNotSetError(IamError):
    """A photo mutation requires a saved profile row to carry the key (US-20, #533).

    Raised by ``save_patient_photo`` / ``delete_patient_photo`` when the
    caller has no ``iam_patient_profiles`` row yet: ``photo_ref`` lives on
    that row, so there is nowhere to attach or clear the key until the profile
    is set. The message is human-safe for the 409 envelope.
    """


class ProfilePhotoTransferError(IamError):
    """The profile-media store write stayed failed after the retry ladder (#533).

    Raised by ``save_patient_photo`` when every ``ProfileMediaStore.save``
    attempt raised a transient :class:`OSError` (NFR-PERF-002 upload
    resilience, mirroring the intake upload ladder). The message names the
    failing patient only - never the ciphertext or object state - so a 502 is
    safe for the envelope and logs.
    """


class OperatorSelfChangeError(IamError):
    """An operator attempted to change their own tier or active state.

    Raised when an admin tries to demote or deactivate themselves. The message
    is human-safe for the 409 envelope.
    """


class OperatorLastAdminError(IamError):
    """An operator change would leave no active admin.

    Raised when demoting or deactivating the last active admin operator. The
    message is human-safe for the 409 envelope.
    """


class OperatorProfileNotFoundError(IamError):
    """The caller has no operator profile row, or it is inactive (self-service).

    Raised by the operator self-service profile and photo routes for a missing
    or deactivated operator authority profile. The route maps it to 404
    ``OPERATOR_PROFILE_NOT_FOUND`` so a revoked account fails closed.
    """

    def __init__(self, identity_id: int | None = None) -> None:
        if identity_id is None:
            super().__init__("operator profile not found or inactive")
        else:
            super().__init__(f"operator profile {identity_id} not found or inactive")
        self.identity_id = identity_id


class OperatorProfilePhotoNotFoundError(IamError):
    """The operator profile has no readable photo (or the object is gone)."""

    def __init__(self, identity_id: int | None = None) -> None:
        if identity_id is None:
            super().__init__("operator has no profile photo")
        else:
            super().__init__(f"operator {identity_id} has no profile photo")
        self.identity_id = identity_id


class OperatorProfilePhotoValidationError(IamError):
    """An operator profile photo upload failed the content-type or size contract."""


class OperatorProfilePhotoTransferError(IamError):
    """The operator profile media store write stayed failed after the retry ladder."""


class OperatorProfilePhotoStoreUnavailableError(IamError):
    """The operator profile media store is unavailable or returned bad data."""


class PatientProfilePhotoStoreUnavailableError(IamError):
    """The patient profile media store is unavailable or returned bad data."""
