"""Tanker ORM model representing municipal water tankers."""

from datetime import datetime, timezone
from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Tanker(Base):
    __tablename__ = "tankers"
    __table_args__ = (
        CheckConstraint("capacity_litres > 0", name="ck_tankers_capacity_positive"),
        CheckConstraint(
            "status IN ('available', 'maintenance', 'inactive')",
            name="ck_tankers_valid_status",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tanker_code: Mapped[str] = mapped_column(String(30), unique=True, nullable=False, index=True)
    registration_number: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    capacity_litres: Mapped[int] = mapped_column(Integer, nullable=False)
    driver_name: Mapped[str] = mapped_column(String(100), nullable=False)
    driver_phone: Mapped[str] = mapped_column(String(15), nullable=False)
    ward_id: Mapped[int] = mapped_column(ForeignKey("wards.id", ondelete="RESTRICT"), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="available")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    ward = relationship("Ward", back_populates="tankers")
    bookings = relationship("Booking", back_populates="tanker")
