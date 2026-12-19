"""Tanker availability check router (Feature 2)."""

from datetime import date
from typing import Literal, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.availability import AvailabilityResponse
from app.services.availability_service import check_tanker_availability

router = APIRouter(tags=["Availability"])


@router.get(
    "/api/availability",
    response_model=AvailabilityResponse,
    summary="Check tanker availability for a ward, date, and time slot",
    description=(
        "Demonstrates Feature 2 across all three tiers: React sends ward/date/slot, "
        "FastAPI validates the parameters and queries PostgreSQL tankers & bookings, "
        "and returns real-time slot availability."
    ),
)
def get_availability(
    ward_id: int = Query(..., gt=0, description="Target municipal ward ID"),
    delivery_date: date = Query(..., alias="date", description="Preferred delivery date (YYYY-MM-DD)"),
    time_slot: Literal["MORNING", "AFTERNOON", "EVENING"] = Query(
        default="MORNING", description="Delivery time slot"
    ),
    capacity: Optional[int] = Query(default=None, gt=0, description="Optional capacity filter in litres"),
    db: Session = Depends(get_db),
) -> AvailabilityResponse:
    return check_tanker_availability(
        db=db,
        ward_id=ward_id,
        delivery_date=delivery_date,
        time_slot=time_slot,
        capacity_litres=capacity,
    )
