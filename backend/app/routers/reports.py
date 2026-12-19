"""Admin dashboard and daily booking report router (Feature 9)."""

from datetime import date
from typing import Literal, Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from app.core.security import require_admin
from app.database import get_db
from app.models.user import User
from app.schemas.report import AdminDashboardSummary, DailyReportResponse
from app.services.report_service import (
    build_daily_report_csv,
    get_admin_dashboard_summary,
    get_daily_report,
)

router = APIRouter(prefix="/api/admin", tags=["Admin Reports"])


@router.get(
    "/dashboard",
    response_model=AdminDashboardSummary,
    summary="Admin KPI dashboard summary (Admin only)",
)
def admin_dashboard(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> AdminDashboardSummary:
    return get_admin_dashboard_summary(db=db)


@router.get(
    "/reports/daily",
    response_model=DailyReportResponse,
    summary="Daily booking report by date (Admin only, supports JSON and CSV)",
)
def daily_booking_report(
    report_date: Optional[date] = Query(
        default=None,
        alias="date",
        description="Report date in YYYY-MM-DD format (defaults to today)",
    ),
    export_format: Literal["json", "csv"] = Query(default="json", alias="format"),
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    target_date = report_date or date.today()
    report = get_daily_report(db=db, report_date=target_date)

    if export_format == "csv":
        csv_body = build_daily_report_csv(report)
        filename = f"stacksplit-daily-report-{target_date.isoformat()}.csv"
        return PlainTextResponse(
            content=csv_body,
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    return report
