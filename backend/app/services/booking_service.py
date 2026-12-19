"""Transactional booking service with double-booking prevention (Features 4, 5, 6, 7, 8, 10)."""

import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional, cast

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models.booking import Booking
from app.models.resident import Resident
from app.models.tanker import Tanker
from app.models.ward import Ward
from app.schemas.booking import (
    BookingCreateRequest,
    BookingResponse,
    BookingStatus,
    NotificationInfo,
    TimeSlot,
)
from app.services.pricing_service import calculate_delivery_charge
from app.services.sms_service import send_booking_confirmation_sms


def serialize_booking(booking: Booking) -> BookingResponse:
    """Convert an ORM Booking (with joined relationships) to a Pydantic BookingResponse."""
    latest_notification = None
    if booking.notifications:
        notif = sorted(booking.notifications, key=lambda n: n.created_at, reverse=True)[0]
        latest_notification = NotificationInfo.model_validate(notif)

    return BookingResponse(
        id=booking.id,
        booking_reference=booking.booking_reference,
        resident_name=booking.resident.full_name,
        mobile_number=booking.resident.mobile_number,
        ward_id=booking.ward_id,
        ward_code=booking.ward.code,
        ward_name=booking.ward.name,
        tanker_id=booking.tanker_id,
        tanker_code=booking.tanker.tanker_code,
        tanker_registration=booking.tanker.registration_number,
        driver_name=booking.tanker.driver_name,
        delivery_date=booking.delivery_date,
        time_slot=cast(TimeSlot, booking.time_slot),
        capacity_litres=booking.capacity_litres,
        delivery_address=booking.delivery_address,
        latitude=booking.latitude,
        longitude=booking.longitude,
        special_instructions=booking.special_instructions,
        base_charge=float(booking.base_charge),
        distance_charge=float(booking.distance_charge),
        slot_surcharge=float(booking.slot_surcharge),
        total_charge=float(booking.total_charge),
        status=cast(BookingStatus, booking.status),
        sms_notification=latest_notification,
        created_at=booking.created_at,
    )


def _generate_booking_reference() -> str:
    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    unique_suffix = uuid.uuid4().hex[:6].upper()
    return f"SS-{date_part}-{unique_suffix}"


def create_booking(db: Session, payload: BookingCreateRequest) -> BookingResponse:
    """
    Create a booking atomically inside a PostgreSQL transaction:
    1. Validate ward & pricing rule on the server.
    2. Lock target tanker row(s) using SELECT ... FOR UPDATE to prevent race conditions.
    3. Verify tanker is free for (delivery_date, time_slot).
    4. Calculate authoritative delivery charge server-side (ignoring any client charge).
    5. Persist Resident + Booking + Mock SMS Notification in one atomic commit.
    6. Catch unique partial-index IntegrityError and return HTTP 409 Conflict.
    """
    ward = db.query(Ward).filter(Ward.id == payload.ward_id, Ward.is_active.is_(True)).first()
    if not ward:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Active ward with ID {payload.ward_id} was not found.",
        )

    # Lock candidate tanker(s) to serialize concurrent booking requests on the same tanker
    if payload.tanker_id is not None:
        tanker = (
            db.query(Tanker)
            .filter(Tanker.id == payload.tanker_id, Tanker.is_active.is_(True))
            .with_for_update()
            .first()
        )
        if not tanker:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Active tanker with ID {payload.tanker_id} was not found.",
            )
        if tanker.ward_id != payload.ward_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected tanker is not assigned to the requested ward.",
            )
        if tanker.status != "available":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Tanker {tanker.tanker_code} is currently marked as '{tanker.status}'.",
            )
        existing_conflict = (
            db.query(Booking)
            .filter(
                Booking.tanker_id == tanker.id,
                Booking.delivery_date == payload.delivery_date,
                Booking.time_slot == payload.time_slot,
                Booking.status != "cancelled",
            )
            .first()
        )
        if existing_conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Tanker {tanker.tanker_code} is already booked for "
                    f"{payload.delivery_date.isoformat()} ({payload.time_slot}). "
                    "Double booking is prohibited."
                ),
            )
        chosen_tanker = tanker
        effective_capacity = tanker.capacity_litres
    else:
        # Auto-assign the first available tanker in the requested ward matching capacity
        candidates = (
            db.query(Tanker)
            .filter(
                Tanker.ward_id == payload.ward_id,
                Tanker.capacity_litres == payload.capacity_litres,
                Tanker.status == "available",
                Tanker.is_active.is_(True),
            )
            .order_by(Tanker.id.asc())
            .with_for_update()
            .all()
        )
        if not candidates:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"No active {payload.capacity_litres}L tankers are assigned to "
                    f"{ward.name}. Please choose another capacity or ward."
                ),
            )
        booked_ids = {
            row[0]
            for row in db.query(Booking.tanker_id)
            .filter(
                Booking.tanker_id.in_([t.id for t in candidates]),
                Booking.delivery_date == payload.delivery_date,
                Booking.time_slot == payload.time_slot,
                Booking.status != "cancelled",
            )
            .all()
        }
        free_candidates = [t for t in candidates if t.id not in booked_ids]
        if not free_candidates:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"All {payload.capacity_litres}L tankers in {ward.name} are already booked for "
                    f"{payload.delivery_date.isoformat()} ({payload.time_slot})."
                ),
            )
        chosen_tanker = free_candidates[0]
        effective_capacity = chosen_tanker.capacity_litres

    # Authoritative server-side delivery charge calculation
    charge = calculate_delivery_charge(
        db=db,
        ward_id=ward.id,
        capacity_litres=effective_capacity,
        time_slot=payload.time_slot,
    )

    # Upsert resident record safely using a savepoint to avoid concurrent new-mobile races
    resident = (
        db.query(Resident)
        .filter(Resident.mobile_number == payload.mobile_number)
        .first()
    )
    if resident:
        resident.full_name = payload.resident_name
    else:
        try:
            with db.begin_nested():
                resident = Resident(
                    full_name=payload.resident_name,
                    mobile_number=payload.mobile_number,
                )
                db.add(resident)
                db.flush()
        except IntegrityError:
            resident = (
                db.query(Resident)
                .filter(Resident.mobile_number == payload.mobile_number)
                .first()
            )
            if resident:
                resident.full_name = payload.resident_name

    if resident is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to resolve resident record.",
        )

    # Fallback map coordinates to ward center if resident did not pick exact pin
    lat = payload.latitude if payload.latitude is not None else ward.latitude
    lng = payload.longitude if payload.longitude is not None else ward.longitude

    booking = Booking(
        booking_reference=_generate_booking_reference(),
        resident_id=resident.id,
        ward_id=ward.id,
        tanker_id=chosen_tanker.id,
        delivery_date=payload.delivery_date,
        time_slot=payload.time_slot,
        capacity_litres=effective_capacity,
        delivery_address=payload.delivery_address,
        latitude=lat,
        longitude=lng,
        special_instructions=payload.special_instructions,
        base_charge=Decimal(str(charge.base_charge)),
        distance_charge=Decimal(str(charge.distance_charge)),
        slot_surcharge=Decimal(str(charge.slot_surcharge)),
        total_charge=Decimal(str(charge.total_charge)),
        status="confirmed",
    )

    try:
        db.add(booking)
        db.flush()

        # Dispatch simulated SMS confirmation and persist log in same transaction
        send_booking_confirmation_sms(
            db=db,
            booking=booking,
            recipient_mobile=resident.mobile_number,
            ward_name=ward.name,
            tanker_code=chosen_tanker.tanker_code,
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Tanker {chosen_tanker.tanker_code} was simultaneously booked for "
                f"{payload.delivery_date.isoformat()} ({payload.time_slot}). Please pick another tanker or slot."
            ),
        )

    # Reload with joined relationships for clean response
    saved = (
        db.query(Booking)
        .options(
            joinedload(Booking.resident),
            joinedload(Booking.ward),
            joinedload(Booking.tanker),
            joinedload(Booking.notifications),
        )
        .filter(Booking.id == booking.id)
        .first()
    )
    assert saved is not None
    return serialize_booking(saved)


def get_booking_by_id(db: Session, booking_id: int) -> Optional[Booking]:
    return (
        db.query(Booking)
        .options(
            joinedload(Booking.resident),
            joinedload(Booking.ward),
            joinedload(Booking.tanker),
            joinedload(Booking.notifications),
        )
        .filter(Booking.id == booking_id)
        .first()
    )
