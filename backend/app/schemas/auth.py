"""Authentication and resident history verification schemas."""

import re
from pydantic import BaseModel, Field, field_validator

MOBILE_REGEX = re.compile(r"^[6-9]\d{9}$")


class AdminLoginRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=60, examples=["admin"])
    password: str = Field(..., min_length=6, max_length=128, examples=["Admin@StackSplit2026"])


class AdminUserResponse(BaseModel):
    id: int
    username: str
    full_name: str
    email: str
    role: str
    is_active: bool

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    user: AdminUserResponse


class ResidentOtpRequest(BaseModel):
    mobile_number: str = Field(..., examples=["9876543210"])

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, value: str) -> str:
        cleaned = value.strip()
        if not MOBILE_REGEX.match(cleaned):
            raise ValueError("Mobile number must be a valid 10-digit Indian number starting with 6, 7, 8, or 9.")
        return cleaned


class ResidentOtpResponse(BaseModel):
    message: str
    mode: str
    simulated_otp: str
    expires_in_seconds: int


class ResidentVerifyRequest(BaseModel):
    mobile_number: str = Field(..., examples=["9876543210"])
    otp_code: str | None = Field(default=None, min_length=6, max_length=6, examples=["482910"])
    booking_reference: str | None = Field(default=None, min_length=5, max_length=40, examples=["SS-20261216-0001"])

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, value: str) -> str:
        cleaned = value.strip()
        if not MOBILE_REGEX.match(cleaned):
            raise ValueError("Mobile number must be a valid 10-digit Indian number starting with 6, 7, 8, or 9.")
        return cleaned


class ResidentTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    mobile_number: str
    role: str = "resident"
