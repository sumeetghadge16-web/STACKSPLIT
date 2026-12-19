"""Booking ORM model with PostgreSQL partial unique index to prevent double booking."""

from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Optional

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Booking(Base):
    __tablename__ = "bookings"
    __table_args__ = (
        CheckConstraint(
            "time_slot IN ('MORNING', 'AFTERNOON', 'EVENING')",
            name="ck_bookings_valid_time_slot",
        ),
        CheckConstraint(
            "status IN ('confirmed', 'pending', 'completed', 'cancelled')",
            name="ck_bookings_valid_status",
        ),
        CheckConstraint("total_charge >= 0", name="ck_bookings_total_charge_non_negative"),
        # Database-level double-booking guard:
        # A tanker cannot hold two non-cancelled bookings on the same date and time_slot.
        Index(
            "uq_active_tanker_date_slot",
            "tanker_id",
            "delivery_date",
            "time_slot",
            unique=True,
            postgresql_where=text("status != 'cancelled'"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    booking_reference: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    resident_id: Mapped[int] = mapped_column(
        ForeignKey("residents.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    ward_id: Mapped[int] = mapped_column(
        ForeignKey("wards.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    tanker_id: Mapped[int] = mapped_column(
        ForeignKey("tankers.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    delivery_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    time_slot: Mapped[str] = mapped_column(String(20), nullable=False)
    capacity_litres: Mapped[int] = mapped_column(Integer, nullable=False)
    delivery_address: Mapped[str] = mapped_column(Text, nullable=False)
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    special_instructions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Server-authoritative charge breakdown
    base_charge: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    distance_charge: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    slot_surcharge: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False, default=Decimal("0.00")
    )
    total_charge: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="confirmed", index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    resident = relationship("Resident", back_populates="bookings")
    ward = relationship("Ward", back_populates="bookings")
    tanker = relationship("Tanker", back_populates="bookings")
    notifications = relationship("Notification", back_populates="booking", cascade="all, delete-orphan")
