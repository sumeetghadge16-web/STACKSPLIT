"""Server-authoritative delivery charge calculation router (Feature 4)."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.pricing_rule import PricingRule
from app.schemas.pricing import ChargeBreakdownResponse, ChargeCalculateRequest
from app.services.pricing_service import calculate_delivery_charge

router = APIRouter(tags=["Pricing"])


@router.post(
    "/api/calculate-charge",
    response_model=ChargeBreakdownResponse,
    summary="Calculate authoritative delivery charge on the server",
    description=(
        "Computes the transparent delivery charge breakdown using database-stored "
        "pricing rules and ward distance. Final booking charges are always recalculated "
        "server-side and never trusted from browser submissions."
    ),
)
def calculate_charge(
    payload: ChargeCalculateRequest,
    db: Session = Depends(get_db),
) -> ChargeBreakdownResponse:
    return calculate_delivery_charge(
        db=db,
        ward_id=payload.ward_id,
        capacity_litres=payload.capacity_litres,
        time_slot=payload.time_slot,
    )


@router.get(
    "/api/pricing-rules",
    summary="Retrieve active municipal tariff slabs",
)
def list_pricing_rules(db: Session = Depends(get_db)) -> list[dict]:
    rules = (
        db.query(PricingRule)
        .filter(PricingRule.is_active.is_(True))
        .order_by(PricingRule.capacity_litres.asc())
        .all()
    )
    return [
        {
            "capacity_litres": r.capacity_litres,
            "base_charge": float(r.base_charge),
            "per_km_rate": float(r.per_km_rate),
            "evening_slot_surcharge": float(r.evening_slot_surcharge),
        }
        for r in rules
    ]
