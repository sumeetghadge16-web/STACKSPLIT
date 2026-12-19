"""Authoritative server-side delivery charge calculation service (Feature 4)."""

from decimal import Decimal, ROUND_HALF_UP
from typing import Literal, cast
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.pricing_rule import PricingRule
from app.models.ward import Ward
from app.schemas.pricing import ChargeBreakdownResponse, TimeSlot


def calculate_delivery_charge(
    db: Session,
    ward_id: int,
    capacity_litres: int,
    time_slot: TimeSlot = "MORNING",
) -> ChargeBreakdownResponse:
    """
    Compute the official delivery charge exclusively on the server using
    database-stored pricing rules and the ward's distance from the depot.

    Formula:
        total_charge = base_charge + (ward.distance_km * per_km_rate) + slot_surcharge
    """
    ward = db.query(Ward).filter(Ward.id == ward_id, Ward.is_active.is_(True)).first()
    if not ward:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Active ward with ID {ward_id} was not found.",
        )

    rule = (
        db.query(PricingRule)
        .filter(
            PricingRule.capacity_litres == capacity_litres,
            PricingRule.is_active.is_(True),
        )
        .first()
    )
    if not rule:
        supported = [
            r.capacity_litres
            for r in db.query(PricingRule)
            .filter(PricingRule.is_active.is_(True))
            .order_by(PricingRule.capacity_litres)
            .all()
        ]
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"No active pricing rule for capacity {capacity_litres} L. "
                f"Supported capacities: {supported}"
            ),
        )

    base_charge = Decimal(rule.base_charge)
    per_km_rate = Decimal(rule.per_km_rate)
    distance = Decimal(str(ward.distance_km))
    distance_charge = (distance * per_km_rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    slot_surcharge = (
        Decimal(rule.evening_slot_surcharge) if time_slot == "EVENING" else Decimal("0.00")
    )
    total_charge = (base_charge + distance_charge + slot_surcharge).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )

    return ChargeBreakdownResponse(
        ward_id=ward.id,
        ward_name=ward.name,
        distance_km=ward.distance_km,
        capacity_litres=capacity_litres,
        time_slot=cast(Literal["MORNING", "AFTERNOON", "EVENING"], time_slot),
        base_charge=float(base_charge),
        per_km_rate=float(per_km_rate),
        distance_charge=float(distance_charge),
        slot_surcharge=float(slot_surcharge),
        total_charge=float(total_charge),
        currency="INR",
        pricing_note=(
            "Authoritative charge calculated server-side from municipal pricing rules "
            f"(Base Rs {base_charge} + {ward.distance_km} km x Rs {per_km_rate}/km"
            + (f" + Evening Surcharge Rs {slot_surcharge}" if slot_surcharge > 0 else "")
            + ")."
        ),
    )
