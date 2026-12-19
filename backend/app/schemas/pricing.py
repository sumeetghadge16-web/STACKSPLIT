"""Delivery charge calculation schemas (server-authoritative pricing)."""

from typing import Literal
from pydantic import BaseModel, Field

TimeSlot = Literal["MORNING", "AFTERNOON", "EVENING"]


class ChargeCalculateRequest(BaseModel):
    ward_id: int = Field(..., gt=0, examples=[1])
    capacity_litres: int = Field(..., gt=0, examples=[10000])
    time_slot: TimeSlot = Field(default="MORNING", examples=["MORNING"])


class ChargeBreakdownResponse(BaseModel):
    ward_id: int
    ward_name: str
    distance_km: float
    capacity_litres: int
    time_slot: TimeSlot
    base_charge: float
    per_km_rate: float
    distance_charge: float
    slot_surcharge: float
    total_charge: float
    currency: str = "INR"
    pricing_note: str
