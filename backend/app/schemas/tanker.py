"""Tanker request and response schemas."""

import re
from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator

MOBILE_REGEX = re.compile(r"^[6-9]\d{9}$")
TankerStatus = Literal["available", "maintenance", "inactive"]


class TankerBase(BaseModel):
    tanker_code: str = Field(..., min_length=3, max_length=30, examples=["TNK-01"])
    registration_number: str = Field(..., min_length=6, max_length=30, examples=["MH-12-WT-1001"])
    capacity_litres: int = Field(..., gt=0, le=50000, examples=[10000])
    driver_name: str = Field(..., min_length=2, max_length=100, examples=["Ramesh Pawar"])
    driver_phone: str = Field(..., examples=["9823456701"])
    ward_id: int = Field(..., gt=0, examples=[1])
    status: TankerStatus = "available"
    is_active: bool = True

    @field_validator("driver_phone")
    @classmethod
    def validate_driver_phone(cls, value: str) -> str:
        cleaned = value.strip()
        if not MOBILE_REGEX.match(cleaned):
            raise ValueError("Driver phone must be a valid 10-digit Indian mobile number starting with 6-9.")
        return cleaned


class TankerCreate(TankerBase):
    pass


class TankerUpdate(BaseModel):
    registration_number: Optional[str] = Field(default=None, min_length=6, max_length=30)
    capacity_litres: Optional[int] = Field(default=None, gt=0, le=50000)
    driver_name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    driver_phone: Optional[str] = None
    ward_id: Optional[int] = Field(default=None, gt=0)
    status: Optional[TankerStatus] = None
    is_active: Optional[bool] = None

    @field_validator("driver_phone")
    @classmethod
    def validate_driver_phone(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return value
        cleaned = value.strip()
        if not MOBILE_REGEX.match(cleaned):
            raise ValueError("Driver phone must be a valid 10-digit Indian mobile number starting with 6-9.")
        return cleaned


class TankerResponse(TankerBase):
    id: int
    ward_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
