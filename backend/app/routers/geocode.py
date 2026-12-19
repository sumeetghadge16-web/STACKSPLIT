"""Optional backend geocoding proxy with safe ward-coordinate fallback (Feature 3)."""

from typing import Optional
import httpx
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.ward import Ward

router = APIRouter(tags=["Map & Geocoding"])


@router.get(
    "/api/geocode",
    summary="Resolve an address or landmark to map coordinates with ward fallback",
    description=(
        "Sends only the general street/area query (never resident name or phone) to "
        "OpenStreetMap Nominatim. Falls back gracefully to the selected ward center "
        "if external geocoding is unavailable or returns no results."
    ),
)
async def geocode_address(
    q: str = Query(..., min_length=3, max_length=250, description="Street/area address text"),
    ward_id: Optional[int] = Query(default=None, gt=0),
    db: Session = Depends(get_db),
) -> dict:
    ward = db.query(Ward).filter(Ward.id == ward_id).first() if ward_id else None
    fallback_lat = ward.latitude if ward else 19.0330
    fallback_lng = ward.longitude if ward else 73.0297

    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            response = await client.get(
                "https://nominatim.openstreetmap.org/search",
                params={"q": q, "format": "json", "limit": 1},
                headers={"User-Agent": "STACKSPLIT-Municipal-Portal/1.0 (academic-project)"},
            )
            if response.status_code == 200:
                results = response.json()
                if results:
                    top = results[0]
                    return {
                        "source": "nominatim",
                        "latitude": float(top["lat"]),
                        "longitude": float(top["lon"]),
                        "display_name": top.get("display_name", q),
                        "fallback_used": False,
                    }
    except Exception:
        pass

    return {
        "source": "ward_fallback",
        "latitude": fallback_lat,
        "longitude": fallback_lng,
        "display_name": (
            f"{ward.name} (Ward Center Fallback – Click map to refine delivery pin)"
            if ward
            else "Navi Mumbai Municipal Area (Fallback – Click map to place pin)"
        ),
        "fallback_used": True,
    }
