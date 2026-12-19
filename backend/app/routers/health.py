"""Health check router."""

from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database import get_db

router = APIRouter(tags=["Health"])


@router.get(
    "/api/health",
    summary="System and database health check",
    description="Verifies that the FastAPI application tier and PostgreSQL database tier are responsive.",
)
def health_check(db: Session = Depends(get_db)) -> dict:
    db_status = "connected"
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_status = "disconnected"

    return {
        "status": "ok" if db_status == "connected" else "degraded",
        "service": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "database": db_status,
        "sms_mode": settings.SMS_PROVIDER_MODE,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
