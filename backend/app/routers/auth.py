"""Authentication router for admin login and controlled resident history verification."""

import secrets
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, get_current_user, verify_password
from app.database import get_db
from app.models.booking import Booking
from app.models.resident import Resident
from app.models.user import User
from app.schemas.auth import (
    AdminLoginRequest,
    AdminUserResponse,
    ResidentOtpRequest,
    ResidentOtpResponse,
    ResidentTokenResponse,
    ResidentVerifyRequest,
    TokenResponse,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

# In-memory short-lived OTP store for local MOCK verification flow.
# Production deployments should back this with Redis and a live SMS gateway.
_MOCK_OTP_STORE: dict[str, tuple[str, datetime]] = {}


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Admin / Operator login",
    description="Authenticate an administrative user and return a signed Bearer JWT.",
)
def admin_login(payload: AdminLoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = db.query(User).filter(User.username == payload.username.strip()).first()
    if not user or not user.is_active or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )

    token = create_access_token(
        subject=user.username,
        role=user.role,
        extra_claims={"user_id": user.id, "full_name": user.full_name},
    )
    return TokenResponse(
        access_token=token,
        role=user.role,
        user=AdminUserResponse.model_validate(user),
    )


@router.get(
    "/me",
    response_model=AdminUserResponse,
    summary="Get current authenticated admin profile",
)
def get_me(current_user: User = Depends(get_current_user)) -> AdminUserResponse:
    return AdminUserResponse.model_validate(current_user)


@router.post(
    "/resident-otp/request",
    response_model=ResidentOtpResponse,
    summary="Request a simulated OTP for resident booking-history access",
    description=(
        "Generates a 6-digit verification code in MOCK mode so residents can prove control "
        "of their mobile number before querying booking history."
    ),
)
def request_resident_otp(payload: ResidentOtpRequest) -> ResidentOtpResponse:
    otp = f"{secrets.randbelow(900000) + 100000}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
    _MOCK_OTP_STORE[payload.mobile_number] = (otp, expires_at)

    return ResidentOtpResponse(
        message="Simulated OTP generated in MOCK mode. Use this code to verify your mobile number.",
        mode=settings.SMS_PROVIDER_MODE,
        simulated_otp=otp,
        expires_in_seconds=600,
    )


@router.post(
    "/resident-verify",
    response_model=ResidentTokenResponse,
    summary="Verify resident identity via simulated OTP or booking reference",
    description=(
        "Issues a scoped Resident Bearer token allowing access ONLY to bookings belonging "
        "to the verified mobile number."
    ),
)
def verify_resident(
    payload: ResidentVerifyRequest,
    db: Session = Depends(get_db),
) -> ResidentTokenResponse:
    verified = False

    if payload.otp_code:
        record = _MOCK_OTP_STORE.get(payload.mobile_number)
        if record:
            stored_otp, expires_at = record
            if secrets.compare_digest(stored_otp, payload.otp_code) and datetime.now(timezone.utc) <= expires_at:
                verified = True
                _MOCK_OTP_STORE.pop(payload.mobile_number, None)

    if not verified and payload.booking_reference:
        match = (
            db.query(Booking)
            .join(Resident, Booking.resident_id == Resident.id)
            .filter(
                Resident.mobile_number == payload.mobile_number,
                Booking.booking_reference == payload.booking_reference.strip().upper(),
            )
            .first()
        )
        if match:
            verified = True

    if not verified:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Verification failed. Provide a valid simulated OTP or matching booking reference.",
        )

    token = create_access_token(
        subject=payload.mobile_number,
        role="resident",
        extra_claims={"mobile_number": payload.mobile_number},
        expires_minutes=120,
    )
    return ResidentTokenResponse(
        access_token=token,
        mobile_number=payload.mobile_number,
    )
