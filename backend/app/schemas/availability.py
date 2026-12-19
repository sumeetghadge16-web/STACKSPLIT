"""Availability check schemas."""

from datetime import date
from typing import Literal, Optional
from pydantic import BaseModel

TimeSlot = Literal["MORNING", "AFTERNOON", "EVENING"]


class AvailableTankerItem(BaseModel):
    id: int
    tanker_code: str
    registration_number: str
    capacity_litres: int
    driver_name: str
    ward_id: int
    ward_name: str
    status: str
    availability_status: Literal["AVAILABLE", "BOOKED", "UNAVAILABLE"]
    estimated_total_charge: float


class AvailabilityResponse(BaseModel):
    ward_id: int
    ward_name: str
    ward_code: str
    delivery_date: date
    time_slot: TimeSlot
    capacity_filter: Optional[int] = None
    total_ward_tankers: int
    available_count: int
    tankers: list[AvailableTankerItem]
