"""Tanker availability checking service (Feature 2)."""

from datetime import date
from typing import Literal, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.booking import Booking
from app.models.tanker import Tanker
from app.models.ward import Ward
from app.schemas.availability import AvailabilityResponse, AvailableTankerItem, TimeSlot
from app.services.pricing_service import calculate_delivery_charge


def check_tanker_availability(
    db: Session,
    ward_id: int,
    delivery_date: date,
    time_slot: TimeSlot,
    capacity_litres: Optional[int] = None,
) -> AvailabilityResponse:
    """
    Query PostgreSQL to determine which tankers assigned to the given ward
    are free for the requested delivery_date and time_slot.
    """
    if delivery_date < date.today():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot check availability for a past delivery date.",
        )

    ward = db.query(Ward).filter(Ward.id == ward_id, Ward.is_active.is_(True)).first()
    if not ward:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Active ward with ID {ward_id} was not found.",
        )

    tanker_query = db.query(Tanker).filter(
        Tanker.ward_id == ward_id,
        Tanker.is_active.is_(True),
    )
    if capacity_litres is not None:
        tanker_query = tanker_query.filter(Tanker.capacity_litres == capacity_litres)

    ward_tankers = tanker_query.order_by(Tanker.capacity_litres.asc(), Tanker.tanker_code.asc()).all()

    booked_rows = (
        db.query(Booking.tanker_id)
        .filter(
            Booking.delivery_date == delivery_date,
            Booking.time_slot == time_slot,
            Booking.status != "cancelled",
        )
        .all()
    )
    booked_tanker_ids = {row[0] for row in booked_rows}

    charge_cache: dict[int, float] = {}
    items: list[AvailableTankerItem] = []
    available_count = 0

    for tanker in ward_tankers:
        if tanker.capacity_litres not in charge_cache:
            try:
                breakdown = calculate_delivery_charge(
                    db=db,
                    ward_id=ward_id,
                    capacity_litres=tanker.capacity_litres,
                    time_slot=time_slot,
                )
                charge_cache[tanker.capacity_litres] = breakdown.total_charge
            except HTTPException:
                charge_cache[tanker.capacity_litres] = 0.0

        avail_status: Literal["AVAILABLE", "BOOKED", "UNAVAILABLE"]
        if tanker.status != "available":
            avail_status = "UNAVAILABLE"
        elif tanker.id in booked_tanker_ids:
            avail_status = "BOOKED"
        else:
            avail_status = "AVAILABLE"
            available_count += 1

        items.append(
            AvailableTankerItem(
                id=tanker.id,
                tanker_code=tanker.tanker_code,
                registration_number=tanker.registration_number,
                capacity_litres=tanker.capacity_litres,
                driver_name=tanker.driver_name,
                ward_id=tanker.ward_id,
                ward_name=ward.name,
                status=tanker.status,
                availability_status=avail_status,
                estimated_total_charge=charge_cache[tanker.capacity_litres],
            )
        )

    return AvailabilityResponse(
        ward_id=ward.id,
        ward_name=ward.name,
        ward_code=ward.code,
        delivery_date=delivery_date,
        time_slot=time_slot,
        capacity_filter=capacity_litres,
        total_ward_tankers=len(ward_tankers),
        available_count=available_count,
        tankers=items,
    )
