"""Bookings creation, confirmation, and controlled history router."""

from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.security import create_access_token, get_optional_token_payload, require_admin
from app.database import get_db
from app.models.booking import Booking
from app.models.resident import Resident
from app.models.user import User
from app.schemas.booking import (
    BookingCreateRequest,
    BookingCreateResponse,
    BookingHistoryResponse,
    BookingResponse,
    BookingStatusUpdateRequest,
)
from app.services.booking_service import create_booking, get_booking_by_id, serialize_booking

router = APIRouter(tags=["Bookings"])


@router.post(
    "/api/bookings",
    response_model=BookingCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new water-tanker booking",
    description=(
        "Validates input independently on the server, locks the tanker inside a PostgreSQL "
        "transaction to prevent double booking (HTTP 409 on conflict), computes authoritative "
        "delivery charges, persists booking history, and dispatches a simulated SMS confirmation."
    ),
)
def create_booking_endpoint(
    payload: BookingCreateRequest,
    db: Session = Depends(get_db),
) -> BookingCreateResponse:
    booking = create_booking(db=db, payload=payload)
    resident_token = create_access_token(
        subject=booking.mobile_number,
        role="resident",
        extra_claims={"mobile_number": booking.mobile_number},
        expires_minutes=120,
    )
    return BookingCreateResponse(
        message="Booking confirmed successfully.",
        booking=booking,
        resident_access_token=resident_token,
    )


@router.get(
    "/api/bookings/history",
    response_model=BookingHistoryResponse,
    summary="Retrieve booking history (controlled access)",
    description=(
        "Protected endpoint: Residents must present a verified Resident Bearer token and can "
        "only view bookings tied to their own mobile number. Admins can query across all records."
    ),
)
def get_booking_history(
    mobile_number: Optional[str] = Query(default=None),
    ward_id: Optional[int] = Query(default=None, gt=0),
    booking_status: Optional[str] = Query(default=None, alias="status"),
    delivery_date: Optional[date] = Query(default=None, alias="date"),
    token_payload: Optional[dict] = Depends(get_optional_token_payload),
    db: Session = Depends(get_db),
) -> BookingHistoryResponse:
    if token_payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication or resident mobile verification is required to view booking history.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    role = token_payload.get("role")
    query = (
        db.query(Booking)
        .join(Resident, Booking.resident_id == Resident.id)
        .options(
            joinedload(Booking.resident),
            joinedload(Booking.ward),
            joinedload(Booking.tanker),
            joinedload(Booking.notifications),
        )
    )

    if role == "resident":
        verified_mobile = token_payload.get("mobile_number") or token_payload.get("sub")
        if mobile_number and mobile_number.strip() != verified_mobile:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Residents may only access booking history for their own verified mobile number.",
            )
        query = query.filter(Resident.mobile_number == verified_mobile)
    elif role in ("admin", "operator"):
        if mobile_number:
            query = query.filter(Resident.mobile_number == mobile_number.strip())
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions to view booking history.",
        )

    if ward_id is not None:
        query = query.filter(Booking.ward_id == ward_id)
    if booking_status:
        query = query.filter(Booking.status == booking_status)
    if delivery_date is not None:
        query = query.filter(Booking.delivery_date == delivery_date)

    bookings = query.order_by(Booking.delivery_date.desc(), Booking.created_at.desc()).all()
    return BookingHistoryResponse(
        total=len(bookings),
        bookings=[serialize_booking(b) for b in bookings],
    )


@router.get(
    "/api/bookings/{booking_id}",
    response_model=BookingResponse,
    summary="Retrieve a single booking confirmation by ID",
)
def get_booking_detail(
    booking_id: int,
    token_payload: Optional[dict] = Depends(get_optional_token_payload),
    db: Session = Depends(get_db),
) -> BookingResponse:
    if token_payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication or resident verification token is required to view booking details.",
        )

    booking = get_booking_by_id(db=db, booking_id=booking_id)
    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Booking with ID {booking_id} was not found.",
        )

    role = token_payload.get("role")
    if role == "resident":
        verified_mobile = token_payload.get("mobile_number") or token_payload.get("sub")
        if booking.resident.mobile_number != verified_mobile:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to view another resident's booking.",
            )
    elif role not in ("admin", "operator"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions.",
        )

    return serialize_booking(booking)


@router.patch(
    "/api/admin/bookings/{booking_id}/status",
    response_model=BookingResponse,
    summary="Update booking status (Admin only)",
)
def update_booking_status(
    booking_id: int,
    payload: BookingStatusUpdateRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> BookingResponse:
    booking = get_booking_by_id(db=db, booking_id=booking_id)
    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Booking with ID {booking_id} not found.",
        )

    booking.status = payload.status
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Cannot change booking status because another active booking already occupies "
                "this tanker for the same date and time slot."
            ),
        )
    db.refresh(booking)
    reloaded = get_booking_by_id(db=db, booking_id=booking_id)
    assert reloaded is not None
    return serialize_booking(reloaded)
