"""Booking creation, confirmation, and booking history schemas."""

import re
from datetime import date, datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

MOBILE_REGEX = re.compile(r"^[6-9]\d{9}$")
TimeSlot = Literal["MORNING", "AFTERNOON", "EVENING"]
BookingStatus = Literal["confirmed", "pending", "completed", "cancelled"]


class BookingCreateRequest(BaseModel):
    """
    Request payload for creating a water-tanker booking.
    Note: Any client-supplied price/charge fields are intentionally ignored (extra='ignore'),
    ensuring the backend always computes the authoritative delivery charge from PostgreSQL rules.
    """

    model_config = ConfigDict(extra="ignore")

    resident_name: str = Field(..., min_length=2, max_length=120, examples=["Aarav Deshmukh"])
    mobile_number: str = Field(..., examples=["9876543210"])
    ward_id: int = Field(..., gt=0, examples=[1])
    tanker_id: Optional[int] = Field(default=None, gt=0, examples=[1])
    delivery_date: date = Field(..., examples=["2026-12-20"])
    time_slot: TimeSlot = Field(..., examples=["MORNING"])
    capacity_litres: int = Field(..., gt=0, examples=[10000])
    delivery_address: str = Field(
        ...,
        min_length=8,
        max_length=500,
        examples=["Plot 14, Lane 3, Shivaji Nagar, Near Water Tank, Navi Mumbai 400705"],
    )
    latitude: Optional[float] = Field(default=None, ge=-90, le=90, examples=[19.0330])
    longitude: Optional[float] = Field(default=None, ge=-180, le=180, examples=[73.0297])
    special_instructions: Optional[str] = Field(default=None, max_length=300)

    @field_validator("resident_name", "delivery_address")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile_number(cls, value: str) -> str:
        cleaned = value.strip()
        if not MOBILE_REGEX.match(cleaned):
            raise ValueError(
                "Invalid mobile number. Must be exactly 10 digits starting with 6, 7, 8, or 9."
            )
        return cleaned

    @field_validator("delivery_date")
    @classmethod
    def validate_not_past_date(cls, value: date) -> date:
        if value < date.today():
            raise ValueError("Delivery date cannot be in the past.")
        return value


class NotificationInfo(BaseModel):
    id: int
    channel: str
    mode: str
    status: str
    recipient_mobile: str
    message: str
    provider_reference: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class BookingResponse(BaseModel):
    id: int
    booking_reference: str
    resident_name: str
    mobile_number: str
    ward_id: int
    ward_code: str
    ward_name: str
    tanker_id: int
    tanker_code: str
    tanker_registration: str
    driver_name: str
    delivery_date: date
    time_slot: TimeSlot
    capacity_litres: int
    delivery_address: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    special_instructions: Optional[str] = None
    base_charge: float
    distance_charge: float
    slot_surcharge: float
    total_charge: float
    status: BookingStatus
    sms_notification: Optional[NotificationInfo] = None
    created_at: datetime


class BookingCreateResponse(BaseModel):
    message: str
    booking: BookingResponse
    resident_access_token: str


class BookingStatusUpdateRequest(BaseModel):
    status: BookingStatus


class BookingHistoryResponse(BaseModel):
    total: int
    bookings: list[BookingResponse]
