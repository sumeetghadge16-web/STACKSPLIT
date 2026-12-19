"""Idempotent database seed script for STACKSPLIT."""

from datetime import date, timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.database import Base, SessionLocal, engine
from app.models import (
    Booking,
    Notification,
    PricingRule,
    Resident,
    Tanker,
    User,
    Ward,
)


def seed_database(db: Session) -> dict:
    """Populate realistic wards, tankers, pricing rules, sample bookings, and demo accounts."""
    created_counts = {
        "users": 0,
        "wards": 0,
        "pricing_rules": 0,
        "tankers": 0,
        "bookings": 0,
    }

    # 1. Seed Demo Admin & Operator Users
    demo_users = [
        {
            "username": settings.SEED_ADMIN_USERNAME,
            "full_name": "Municipal Water Commissioner",
            "email": settings.SEED_ADMIN_EMAIL,
            "password": settings.SEED_ADMIN_PASSWORD,
            "role": "admin",
        },
        {
            "username": settings.SEED_OPERATOR_USERNAME,
            "full_name": "Ward Dispatch Operator",
            "email": settings.SEED_OPERATOR_EMAIL,
            "password": settings.SEED_OPERATOR_PASSWORD,
            "role": "operator",
        },
    ]
    for u in demo_users:
        if not db.query(User).filter(User.username == u["username"]).first():
            db.add(
                User(
                    username=u["username"],
                    full_name=u["full_name"],
                    email=u["email"],
                    hashed_password=hash_password(u["password"]),
                    role=u["role"],
                    is_active=True,
                )
            )
            created_counts["users"] += 1
    db.flush()

    # 2. Seed Municipal Wards (6 realistic Navi Mumbai / Kharghar-area wards)
    ward_specs: list[dict[str, Any]] = [
        {
            "code": "WARD-01",
            "name": "Ward 1 – Kharghar Sector 10",
            "zone": "North Zone",
            "distance_km": 4.0,
            "latitude": 19.0473,
            "longitude": 73.0699,
        },
        {
            "code": "WARD-02",
            "name": "Ward 2 – Kamothe Extension",
            "zone": "East Zone",
            "distance_km": 6.5,
            "latitude": 19.0196,
            "longitude": 73.0909,
        },
        {
            "code": "WARD-03",
            "name": "Ward 3 – Kalamboli Hills",
            "zone": "East Zone",
            "distance_km": 8.0,
            "latitude": 19.0338,
            "longitude": 73.1021,
        },
        {
            "code": "WARD-04",
            "name": "Ward 4 – Taloja Phase II",
            "zone": "North-East Zone",
            "distance_km": 11.5,
            "latitude": 19.0725,
            "longitude": 73.0982,
        },
        {
            "code": "WARD-05",
            "name": "Ward 5 – Ulwe Coastal Belt",
            "zone": "South Zone",
            "distance_km": 9.0,
            "latitude": 18.9721,
            "longitude": 73.0289,
        },
        {
            "code": "WARD-06",
            "name": "Ward 6 – Panvel Rural East",
            "zone": "South-East Zone",
            "distance_km": 12.0,
            "latitude": 18.9894,
            "longitude": 73.1175,
        },
    ]
    wards_by_code: dict[str, Ward] = {}
    for w in ward_specs:
        existing_ward = db.query(Ward).filter(Ward.code == w["code"]).first()
        if not existing_ward:
            existing_ward = Ward(**w, is_active=True)
            db.add(existing_ward)
            db.flush()
            created_counts["wards"] += 1
        wards_by_code[str(w["code"])] = existing_ward

    # 3. Seed Authoritative Server-Side Pricing Rules
    pricing_specs = [
        {
            "capacity_litres": 5000,
            "base_charge": Decimal("450.00"),
            "per_km_rate": Decimal("25.00"),
            "evening_slot_surcharge": Decimal("75.00"),
        },
        {
            "capacity_litres": 10000,
            "base_charge": Decimal("800.00"),
            "per_km_rate": Decimal("35.00"),
            "evening_slot_surcharge": Decimal("100.00"),
        },
        {
            "capacity_litres": 15000,
            "base_charge": Decimal("1150.00"),
            "per_km_rate": Decimal("45.00"),
            "evening_slot_surcharge": Decimal("150.00"),
        },
    ]
    for p in pricing_specs:
        if not db.query(PricingRule).filter(PricingRule.capacity_litres == p["capacity_litres"]).first():
            db.add(PricingRule(**p, is_active=True))
            created_counts["pricing_rules"] += 1
    db.flush()

    # 4. Seed 12 Municipal Water Tankers across the 6 wards
    tanker_specs = [
        ("TNK-01", "MH-46-WT-1001", 5000, "Ramesh Pawar", "9820100001", "WARD-01", "available"),
        ("TNK-02", "MH-46-WT-1002", 10000, "Suresh Jadhav", "9820100002", "WARD-01", "available"),
        ("TNK-03", "MH-46-WT-1003", 15000, "Vijay Shinde", "9820100003", "WARD-01", "available"),
        ("TNK-04", "MH-46-WT-1004", 5000, "Mahesh Patil", "9820100004", "WARD-02", "available"),
        ("TNK-05", "MH-46-WT-1005", 10000, "Ganesh More", "9820100005", "WARD-02", "available"),
        ("TNK-06", "MH-46-WT-1006", 10000, "Prakash Kale", "9820100006", "WARD-03", "available"),
        ("TNK-07", "MH-46-WT-1007", 15000, "Deepak Sawant", "9820100007", "WARD-03", "maintenance"),
        ("TNK-08", "MH-46-WT-1008", 5000, "Santosh Gaikwad", "9820100008", "WARD-04", "available"),
        ("TNK-09", "MH-46-WT-1009", 10000, "Nitin Chavan", "9820100009", "WARD-04", "available"),
        ("TNK-10", "MH-46-WT-1010", 5000, "Anil Bhosale", "9820100010", "WARD-05", "available"),
        ("TNK-11", "MH-46-WT-1011", 10000, "Rajesh Kadam", "9820100011", "WARD-05", "available"),
        ("TNK-12", "MH-46-WT-1012", 15000, "Sunil Deshmukh", "9820100012", "WARD-06", "available"),
    ]
    tankers_by_code: dict[str, Tanker] = {}
    for code, reg, cap, driver, phone, w_code, st in tanker_specs:
        existing_tanker = db.query(Tanker).filter(Tanker.tanker_code == code).first()
        if not existing_tanker:
            existing_tanker = Tanker(
                tanker_code=code,
                registration_number=reg,
                capacity_litres=cap,
                driver_name=driver,
                driver_phone=phone,
                ward_id=wards_by_code[w_code].id,
                status=st,
                is_active=True,
            )
            db.add(existing_tanker)
            db.flush()
            created_counts["tankers"] += 1
        tankers_by_code[code] = existing_tanker

    # 5. Seed Sample Bookings (only if no bookings exist yet)
    if db.query(Booking).count() == 0:
        today = date.today()
        tomorrow = today + timedelta(days=1)

        sample_bookings: list[dict[str, Any]] = [
            {
                "ref": "SS-DEMO-0001",
                "name": "Priya Kulkarni",
                "mobile": "9876543210",
                "ward_code": "WARD-01",
                "tanker_code": "TNK-02",
                "date": today,
                "slot": "MORNING",
                "address": "Plot 24, Sector 10, Near Central Park, Kharghar, Navi Mumbai",
                "base": Decimal("800.00"),
                "dist": Decimal("140.00"),
                "surcharge": Decimal("0.00"),
                "total": Decimal("940.00"),
                "status": "confirmed",
            },
            {
                "ref": "SS-DEMO-0002",
                "name": "Rohit Deshpande",
                "mobile": "9811223344",
                "ward_code": "WARD-02",
                "tanker_code": "TNK-04",
                "date": today,
                "slot": "AFTERNOON",
                "address": "Flat 102, Sai Krupa Residency, Sector 18, Kamothe",
                "base": Decimal("450.00"),
                "dist": Decimal("162.50"),
                "surcharge": Decimal("0.00"),
                "total": Decimal("612.50"),
                "status": "confirmed",
            },
            {
                "ref": "SS-DEMO-0003",
                "name": "Snehal Joshi",
                "mobile": "9765432109",
                "ward_code": "WARD-04",
                "tanker_code": "TNK-09",
                "date": today,
                "slot": "EVENING",
                "address": "Row House 7, Hill View Society, Taloja Phase II",
                "base": Decimal("800.00"),
                "dist": Decimal("402.50"),
                "surcharge": Decimal("100.00"),
                "total": Decimal("1302.50"),
                "status": "pending",
            },
            {
                "ref": "SS-DEMO-0004",
                "name": "Priya Kulkarni",
                "mobile": "9876543210",
                "ward_code": "WARD-01",
                "tanker_code": "TNK-01",
                "date": tomorrow,
                "slot": "MORNING",
                "address": "Plot 24, Sector 10, Near Central Park, Kharghar, Navi Mumbai",
                "base": Decimal("450.00"),
                "dist": Decimal("100.00"),
                "surcharge": Decimal("0.00"),
                "total": Decimal("550.00"),
                "status": "confirmed",
            },
            {
                "ref": "SS-DEMO-0005",
                "name": "Amit Naik",
                "mobile": "9123456780",
                "ward_code": "WARD-05",
                "tanker_code": "TNK-10",
                "date": today,
                "slot": "MORNING",
                "address": "Sector 19, Plot 88, Near Bamandongri Station, Ulwe",
                "base": Decimal("450.00"),
                "dist": Decimal("225.00"),
                "surcharge": Decimal("0.00"),
                "total": Decimal("675.00"),
                "status": "cancelled",
            },
        ]

        for item in sample_bookings:
            resident = db.query(Resident).filter(Resident.mobile_number == item["mobile"]).first()
            if not resident:
                resident = Resident(full_name=item["name"], mobile_number=item["mobile"])
                db.add(resident)
                db.flush()

            ward = wards_by_code[item["ward_code"]]
            tanker = tankers_by_code[item["tanker_code"]]
            booking = Booking(
                booking_reference=item["ref"],
                resident_id=resident.id,
                ward_id=ward.id,
                tanker_id=tanker.id,
                delivery_date=item["date"],
                time_slot=item["slot"],
                capacity_litres=tanker.capacity_litres,
                delivery_address=item["address"],
                latitude=ward.latitude,
                longitude=ward.longitude,
                base_charge=item["base"],
                distance_charge=item["dist"],
                slot_surcharge=item["surcharge"],
                total_charge=item["total"],
                status=item["status"],
            )
            db.add(booking)
            db.flush()

            db.add(
                Notification(
                    booking_id=booking.id,
                    recipient_mobile=resident.mobile_number,
                    channel="SMS",
                    mode="MOCK",
                    status="SIMULATED_SENT",
                    provider_reference=f"MOCK-SEED-{item['ref'][-4:]}",
                    message=(
                        f"[SIMULATED SMS] STACKSPLIT Booking {item['ref']} for {ward.name} "
                        f"on {item['date'].isoformat()} ({item['slot']}), Tanker {tanker.tanker_code}, "
                        f"Total Rs {float(item['total']):.2f}."
                    ),
                )
            )
            created_counts["bookings"] += 1

    db.commit()
    return created_counts


def main() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        counts = seed_database(db)
        print(f"STACKSPLIT database seeded successfully: {counts}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
