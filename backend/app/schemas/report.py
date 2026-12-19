"""Admin dashboard statistics and daily booking report schemas."""

from datetime import date
from pydantic import BaseModel

from app.schemas.booking import BookingResponse


class WardSummaryItem(BaseModel):
    ward_id: int
    ward_name: str
    booking_count: int
    total_revenue: float


class DailyReportResponse(BaseModel):
    report_date: date
    total_bookings: int
    confirmed_count: int
    pending_count: int
    completed_count: int
    cancelled_count: int
    total_revenue: float
    ward_breakdown: list[WardSummaryItem]
    bookings: list[BookingResponse]


class AdminDashboardSummary(BaseModel):
    total_bookings: int
    todays_bookings: int
    available_tankers: int
    unavailable_tankers: int
    active_wards: int
    confirmed_bookings: int
    cancelled_bookings: int
    pending_bookings: int
    total_revenue: float
    recent_bookings: list[BookingResponse]
