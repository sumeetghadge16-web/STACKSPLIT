"""Admin daily booking report and dashboard aggregation service (Feature 9)."""

import csv
import io
from collections import defaultdict
from datetime import date
from sqlalchemy.orm import Session, joinedload

from app.models.booking import Booking
from app.models.tanker import Tanker
from app.models.ward import Ward
from app.schemas.report import AdminDashboardSummary, DailyReportResponse, WardSummaryItem
from app.services.booking_service import serialize_booking


def get_daily_report(db: Session, report_date: date) -> DailyReportResponse:
    """Aggregate bookings, status counts, revenue, and ward breakdown for a single date."""
    bookings = (
        db.query(Booking)
        .options(
            joinedload(Booking.resident),
            joinedload(Booking.ward),
            joinedload(Booking.tanker),
            joinedload(Booking.notifications),
        )
        .filter(Booking.delivery_date == report_date)
        .order_by(Booking.created_at.desc())
        .all()
    )

    confirmed_count = sum(1 for b in bookings if b.status == "confirmed")
    pending_count = sum(1 for b in bookings if b.status == "pending")
    completed_count = sum(1 for b in bookings if b.status == "completed")
    cancelled_count = sum(1 for b in bookings if b.status == "cancelled")

    total_revenue = round(
        sum(float(b.total_charge) for b in bookings if b.status != "cancelled"), 2
    )

    ward_map: dict[int, dict] = defaultdict(
        lambda: {"ward_id": 0, "ward_name": "", "booking_count": 0, "total_revenue": 0.0}
    )
    for b in bookings:
        entry = ward_map[b.ward_id]
        entry["ward_id"] = b.ward_id
        entry["ward_name"] = b.ward.name
        entry["booking_count"] += 1
        if b.status != "cancelled":
            entry["total_revenue"] = round(entry["total_revenue"] + float(b.total_charge), 2)

    ward_breakdown = [
        WardSummaryItem(**vals)
        for vals in sorted(ward_map.values(), key=lambda x: x["booking_count"], reverse=True)
    ]

    return DailyReportResponse(
        report_date=report_date,
        total_bookings=len(bookings),
        confirmed_count=confirmed_count,
        pending_count=pending_count,
        completed_count=completed_count,
        cancelled_count=cancelled_count,
        total_revenue=total_revenue,
        ward_breakdown=ward_breakdown,
        bookings=[serialize_booking(b) for b in bookings],
    )


def build_daily_report_csv(report: DailyReportResponse) -> str:
    """Generate a UTF-8 CSV export string for the daily booking report."""
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Booking Ref",
            "Delivery Date",
            "Time Slot",
            "Resident Name",
            "Mobile Number",
            "Ward",
            "Tanker Code",
            "Capacity (L)",
            "Base Charge (INR)",
            "Distance Charge (INR)",
            "Slot Surcharge (INR)",
            "Total Charge (INR)",
            "Status",
            "SMS Status",
            "Delivery Address",
        ]
    )
    for b in report.bookings:
        writer.writerow(
            [
                b.booking_reference,
                b.delivery_date.isoformat(),
                b.time_slot,
                b.resident_name,
                b.mobile_number,
                b.ward_name,
                b.tanker_code,
                b.capacity_litres,
                f"{b.base_charge:.2f}",
                f"{b.distance_charge:.2f}",
                f"{b.slot_surcharge:.2f}",
                f"{b.total_charge:.2f}",
                b.status,
                b.sms_notification.status if b.sms_notification else "N/A",
                b.delivery_address,
            ]
        )
    return output.getvalue()


def get_admin_dashboard_summary(db: Session) -> AdminDashboardSummary:
    """Compute overall KPIs and recent bookings for the admin dashboard."""
    today = date.today()
    all_bookings = (
        db.query(Booking)
        .options(
            joinedload(Booking.resident),
            joinedload(Booking.ward),
            joinedload(Booking.tanker),
            joinedload(Booking.notifications),
        )
        .order_by(Booking.created_at.desc())
        .all()
    )

    tankers = db.query(Tanker).all()
    available_tankers = sum(1 for t in tankers if t.is_active and t.status == "available")
    unavailable_tankers = len(tankers) - available_tankers
    active_wards = db.query(Ward).filter(Ward.is_active.is_(True)).count()

    return AdminDashboardSummary(
        total_bookings=len(all_bookings),
        todays_bookings=sum(1 for b in all_bookings if b.delivery_date == today),
        available_tankers=available_tankers,
        unavailable_tankers=unavailable_tankers,
        active_wards=active_wards,
        confirmed_bookings=sum(1 for b in all_bookings if b.status == "confirmed"),
        cancelled_bookings=sum(1 for b in all_bookings if b.status == "cancelled"),
        pending_bookings=sum(1 for b in all_bookings if b.status == "pending"),
        total_revenue=round(
            sum(float(b.total_charge) for b in all_bookings if b.status != "cancelled"), 2
        ),
        recent_bookings=[serialize_booking(b) for b in all_bookings[:10]],
    )
