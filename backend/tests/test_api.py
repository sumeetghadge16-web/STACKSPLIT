"""Comprehensive automated backend tests covering all 10 STACKSPLIT assignment features."""

from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

from fastapi.testclient import TestClient


def _future_date(days_ahead: int = 3) -> str:
    return (date.today() + timedelta(days=days_ahead)).isoformat()


def _get_ward_and_tanker(client: TestClient, ward_code: str = "WARD-01"):
    wards = client.get("/api/wards").json()
    ward = next(w for w in wards if w["code"] == ward_code)
    tankers = client.get(f"/api/tankers?ward_id={ward['id']}").json()
    available = next(t for t in tankers if t["status"] == "available")
    return ward, available


# 1. Health check
def test_health_endpoint(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
    assert body["sms_mode"] == "MOCK"


# 2. Valid booking + Feature 8 confirmation + Feature 5 Mock SMS
def test_valid_booking_and_mock_sms_status(client: TestClient):
    ward, tanker = _get_ward_and_tanker(client, "WARD-01")
    payload = {
        "resident_name": "Meera Joshi",
        "mobile_number": "9820554433",
        "ward_id": ward["id"],
        "tanker_id": tanker["id"],
        "delivery_date": _future_date(5),
        "time_slot": "MORNING",
        "capacity_litres": tanker["capacity_litres"],
        "delivery_address": "Plot 12, Sector 10, Kharghar, Navi Mumbai",
        "special_instructions": "Call upon reaching main gate",
    }
    res = client.post("/api/bookings", json=payload)
    assert res.status_code == 201, res.text
    data = res.json()
    assert data["message"] == "Booking confirmed successfully."
    assert data["resident_access_token"]

    booking = data["booking"]
    assert booking["booking_reference"].startswith("SS-")
    assert booking["resident_name"] == "Meera Joshi"
    assert booking["mobile_number"] == "9820554433"
    assert booking["status"] == "confirmed"
    assert booking["total_charge"] > 0

    # Verify Feature 5: Mock SMS confirmation persisted and clearly marked SIMULATED
    sms = booking["sms_notification"]
    assert sms is not None
    assert sms["channel"] == "SMS"
    assert sms["mode"] == "MOCK"
    assert sms["status"] == "SIMULATED_SENT"
    assert "[SIMULATED SMS]" in sms["message"]


# 3. Missing required fields
def test_missing_required_fields(client: TestClient):
    res = client.post(
        "/api/bookings",
        json={
            "resident_name": "Incomplete User",
            "mobile_number": "9876543210",
        },
    )
    assert res.status_code == 422


# 4. Invalid mobile number (Feature 10 server-side validation)
def test_invalid_mobile_numbers_rejected_on_server(client: TestClient):
    ward, tanker = _get_ward_and_tanker(client, "WARD-01")
    invalid_numbers = ["1234567890", "5876543210", "987654321", "98765432101", "98765abcde", ""]
    for bad_mobile in invalid_numbers:
        res = client.post(
            "/api/bookings",
            json={
                "resident_name": "Test Resident",
                "mobile_number": bad_mobile,
                "ward_id": ward["id"],
                "tanker_id": tanker["id"],
                "delivery_date": _future_date(4),
                "time_slot": "MORNING",
                "capacity_litres": tanker["capacity_litres"],
                "delivery_address": "101 Main Road, Kharghar",
            },
        )
        assert res.status_code == 422, f"Expected 422 for mobile '{bad_mobile}', got {res.status_code}"


# 5. Invalid ward
def test_invalid_ward_returns_404(client: TestClient):
    res = client.post(
        "/api/bookings",
        json={
            "resident_name": "Invalid Ward Resident",
            "mobile_number": "9876543211",
            "ward_id": 99999,
            "delivery_date": _future_date(4),
            "time_slot": "MORNING",
            "capacity_litres": 5000,
            "delivery_address": "Plot 9, Unknown Sector, Navi Mumbai",
        },
    )
    assert res.status_code == 404


# 6. Past delivery date rejected
def test_past_delivery_date_rejected(client: TestClient):
    ward, tanker = _get_ward_and_tanker(client, "WARD-01")
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    res = client.post(
        "/api/bookings",
        json={
            "resident_name": "Past Date Resident",
            "mobile_number": "9876543212",
            "ward_id": ward["id"],
            "tanker_id": tanker["id"],
            "delivery_date": yesterday,
            "time_slot": "MORNING",
            "capacity_litres": tanker["capacity_litres"],
            "delivery_address": "Plot 5, Sector 10, Kharghar",
        },
    )
    assert res.status_code == 422


# 7. Availability checking (Feature 2) & no available tankers edge case
def test_availability_check_and_no_available_tankers(client: TestClient):
    ward, tanker = _get_ward_and_tanker(client, "WARD-06")  # Ward 6 has 1 tanker (TNK-12, 15000L)
    target_date = _future_date(6)

    # Before booking: 1 tanker available
    res_before = client.get(
        f"/api/availability?ward_id={ward['id']}&date={target_date}&time_slot=AFTERNOON"
    )
    assert res_before.status_code == 200
    body_before = res_before.json()
    assert body_before["available_count"] == 1
    assert body_before["tankers"][0]["availability_status"] == "AVAILABLE"

    # Book the single tanker in WARD-06
    book_res = client.post(
        "/api/bookings",
        json={
            "resident_name": "Panvel Resident",
            "mobile_number": "9822334455",
            "ward_id": ward["id"],
            "tanker_id": tanker["id"],
            "delivery_date": target_date,
            "time_slot": "AFTERNOON",
            "capacity_litres": tanker["capacity_litres"],
            "delivery_address": "House 11, Panvel Rural East Road",
        },
    )
    assert book_res.status_code == 201

    # After booking: 0 tankers available
    res_after = client.get(
        f"/api/availability?ward_id={ward['id']}&date={target_date}&time_slot=AFTERNOON"
    )
    assert res_after.status_code == 200
    body_after = res_after.json()
    assert body_after["available_count"] == 0
    assert body_after["tankers"][0]["availability_status"] == "BOOKED"

    # Attempting to auto-assign another booking for the same slot returns 409
    res_none = client.post(
        "/api/bookings",
        json={
            "resident_name": "Second Panvel Resident",
            "mobile_number": "9822334456",
            "ward_id": ward["id"],
            "delivery_date": target_date,
            "time_slot": "AFTERNOON",
            "capacity_litres": tanker["capacity_litres"],
            "delivery_address": "House 12, Panvel Rural East Road",
        },
    )
    assert res_none.status_code == 409


# 8. Delivery charge calculation (Feature 4) + client price tampering rejected/ignored
def test_delivery_charge_calculation_and_tamper_resistance(client: TestClient):
    ward, tanker = _get_ward_and_tanker(client, "WARD-01")  # distance_km = 4.0

    # 10,000L EVENING -> Base 800 + (4.0 * 35 = 140) + Evening surcharge 100 = 1040.00
    calc_res = client.post(
        "/api/calculate-charge",
        json={
            "ward_id": ward["id"],
            "capacity_litres": 10000,
            "time_slot": "EVENING",
        },
    )
    assert calc_res.status_code == 200
    calc = calc_res.json()
    assert calc["base_charge"] == 800.0
    assert calc["distance_charge"] == 140.0
    assert calc["slot_surcharge"] == 100.0
    assert calc["total_charge"] == 1040.0

    # Tampered booking attempt sending total_charge=1.00 from browser
    tanker_10k = next(
        t for t in client.get(f"/api/tankers?ward_id={ward['id']}").json() if t["capacity_litres"] == 10000
    )
    book_res = client.post(
        "/api/bookings",
        json={
            "resident_name": "Price Tamper Tester",
            "mobile_number": "9899887766",
            "ward_id": ward["id"],
            "tanker_id": tanker_10k["id"],
            "delivery_date": _future_date(7),
            "time_slot": "EVENING",
            "capacity_litres": 10000,
            "delivery_address": "Sector 10, Plot 55, Kharghar",
            "total_charge": 1.00,
            "base_charge": 0.00,
        },
    )
    assert book_res.status_code == 201
    assert book_res.json()["booking"]["total_charge"] == 1040.0


# 9. Booking history retrieval, controlled access, and empty history (Feature 6)
def test_booking_history_controlled_access_and_empty_state(client: TestClient):
    # Unauthenticated request must fail with 401
    unauth = client.get("/api/bookings/history")
    assert unauth.status_code == 401

    # Verify seeded resident Priya (9876543210) using simulated OTP flow
    otp_res = client.post("/api/auth/resident-otp/request", json={"mobile_number": "9876543210"})
    assert otp_res.status_code == 200
    otp_code = otp_res.json()["simulated_otp"]

    verify_res = client.post(
        "/api/auth/resident-verify",
        json={"mobile_number": "9876543210", "otp_code": otp_code},
    )
    assert verify_res.status_code == 200
    res_headers = {"Authorization": f"Bearer {verify_res.json()['access_token']}"}

    # Resident retrieves own bookings
    hist = client.get("/api/bookings/history", headers=res_headers)
    assert hist.status_code == 200
    assert hist.json()["total"] == 2
    assert all(b["mobile_number"] == "9876543210" for b in hist.json()["bookings"])

    # Resident attempting to read another resident's mobile must be forbidden (403)
    other = client.get("/api/bookings/history?mobile_number=9811223344", headers=res_headers)
    assert other.status_code == 403

    # Resident with zero bookings gets clean empty history
    otp_empty = client.post("/api/auth/resident-otp/request", json={"mobile_number": "9000000099"}).json()
    verify_empty = client.post(
        "/api/auth/resident-verify",
        json={"mobile_number": "9000000099", "otp_code": otp_empty["simulated_otp"]},
    ).json()
    empty_hist = client.get(
        "/api/bookings/history",
        headers={"Authorization": f"Bearer {verify_empty['access_token']}"},
    )
    assert empty_hist.status_code == 200
    assert empty_hist.json() == {"total": 0, "bookings": []}


# 10. Duplicate booking prevention (sequential + concurrent) (Feature 7)
def test_duplicate_booking_prevention_sequential_and_concurrent(client: TestClient, admin_headers: dict):
    ward, tanker = _get_ward_and_tanker(client, "WARD-01")
    target_date = _future_date(8)

    base_payload = {
        "resident_name": "Resident One",
        "mobile_number": "9810000001",
        "ward_id": ward["id"],
        "tanker_id": tanker["id"],
        "delivery_date": target_date,
        "time_slot": "MORNING",
        "capacity_litres": tanker["capacity_litres"],
        "delivery_address": "Plot 1, Sector 10, Kharghar",
    }

    # Sequential duplicate check
    first = client.post("/api/bookings", json=base_payload)
    assert first.status_code == 201
    second = client.post(
        "/api/bookings",
        json={**base_payload, "resident_name": "Resident Two", "mobile_number": "9810000002"},
    )
    assert second.status_code == 409

    # Cancelling the first booking releases the slot (partial unique index)
    booking_id = first.json()["booking"]["id"]
    cancel = client.patch(
        f"/api/admin/bookings/{booking_id}/status",
        json={"status": "cancelled"},
        headers=admin_headers,
    )
    assert cancel.status_code == 200

    # Concurrent simultaneous booking attempts for the freed slot
    concurrent_date = _future_date(9)
    p1 = {**base_payload, "delivery_date": concurrent_date, "mobile_number": "9810000011"}
    p2 = {**base_payload, "delivery_date": concurrent_date, "mobile_number": "9810000012"}

    def submit(payload):
        return client.post("/api/bookings", json=payload).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(submit, p1)
        f2 = pool.submit(submit, p2)
        statuses = sorted([f1.result(), f2.result()])

    assert statuses == [201, 409], f"Expected [201, 409] for concurrent collision, got {statuses}"


# 11. Admin daily report generation, empty date, and CSV export (Feature 9)
def test_admin_daily_report_and_empty_date(client: TestClient, admin_headers: dict):
    today = date.today().isoformat()
    res = client.get(f"/api/admin/reports/daily?date={today}", headers=admin_headers)
    assert res.status_code == 200
    report = res.json()
    assert report["report_date"] == today
    assert report["total_bookings"] == 4
    assert report["confirmed_count"] == 2
    assert report["pending_count"] == 1
    assert report["cancelled_count"] == 1
    assert report["total_revenue"] > 0

    # CSV export works
    csv_res = client.get(f"/api/admin/reports/daily?date={today}&format=csv", headers=admin_headers)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "Booking Ref,Delivery Date" in csv_res.text

    # Date without bookings
    empty_date = _future_date(45)
    empty_res = client.get(f"/api/admin/reports/daily?date={empty_date}", headers=admin_headers)
    assert empty_res.status_code == 200
    empty_report = empty_res.json()
    assert empty_report["total_bookings"] == 0
    assert empty_report["bookings"] == []


# 12. Unauthorised admin access protection
def test_unauthorized_admin_access_blocked(client: TestClient):
    # No credentials -> 401
    assert client.get("/api/admin/reports/daily").status_code == 401
    assert client.get("/api/admin/dashboard").status_code == 401
    assert client.post("/api/admin/wards", json={}).status_code == 401

    # Resident token trying to hit admin endpoint -> 403
    otp = client.post("/api/auth/resident-otp/request", json={"mobile_number": "9876543210"}).json()
    verify = client.post(
        "/api/auth/resident-verify",
        json={"mobile_number": "9876543210", "otp_code": otp["simulated_otp"]},
    ).json()
    res_headers = {"Authorization": f"Bearer {verify['access_token']}"}
    assert client.get("/api/admin/reports/daily", headers=res_headers).status_code == 403

    # Operator token trying to hit admin-only endpoint -> 403
    op_login = client.post(
        "/api/auth/login",
        json={"username": "operator", "password": "Operator@StackSplit2026"},
    )
    assert op_login.status_code == 200
    op_headers = {"Authorization": f"Bearer {op_login.json()['access_token']}"}
    assert client.get("/api/admin/reports/daily", headers=op_headers).status_code == 403


# 13. Admin Tanker & Ward CRUD + Invalid API requests
def test_admin_ward_tanker_crud_and_invalid_requests(client: TestClient, admin_headers: dict):
    # Create ward
    new_ward = client.post(
        "/api/admin/wards",
        headers=admin_headers,
        json={
            "code": "WARD-07",
            "name": "Ward 7 – Belapur Foothills",
            "zone": "West Zone",
            "distance_km": 5.5,
            "latitude": 19.0180,
            "longitude": 73.0390,
            "is_active": True,
        },
    )
    assert new_ward.status_code == 201
    ward_id = new_ward.json()["id"]

    # Create tanker in new ward
    new_tanker = client.post(
        "/api/admin/tankers",
        headers=admin_headers,
        json={
            "tanker_code": "TNK-13",
            "registration_number": "MH-46-WT-1013",
            "capacity_litres": 10000,
            "driver_name": "Kiran Pawar",
            "driver_phone": "9820100099",
            "ward_id": ward_id,
            "status": "available",
            "is_active": True,
        },
    )
    assert new_tanker.status_code == 201
    tanker_id = new_tanker.json()["id"]

    # Toggle tanker to maintenance
    upd = client.put(
        f"/api/admin/tankers/{tanker_id}",
        headers=admin_headers,
        json={"status": "maintenance"},
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "maintenance"

    # Invalid requests
    assert client.get("/api/availability?ward_id=-1&date=bad-date").status_code == 422
    assert client.get("/api/bookings/999999", headers=admin_headers).status_code == 404


# 14. Reactivating a cancelled booking into an occupied slot returns 409 Conflict (not 500)
def test_reactivating_cancelled_booking_collision_returns_409(
    client: TestClient, admin_headers: dict
):
    ward, tanker = _get_ward_and_tanker(client, "WARD-01")
    target_date = _future_date(12)

    b1 = client.post(
        "/api/bookings",
        json={
            "resident_name": "First Resident",
            "mobile_number": "9810101010",
            "ward_id": ward["id"],
            "tanker_id": tanker["id"],
            "delivery_date": target_date,
            "time_slot": "AFTERNOON",
            "capacity_litres": tanker["capacity_litres"],
            "delivery_address": "Plot 10, Sector 10, Kharghar",
        },
    )
    assert b1.status_code == 201
    b1_id = b1.json()["booking"]["id"]

    # Cancel booking 1
    assert (
        client.patch(
            f"/api/admin/bookings/{b1_id}/status",
            json={"status": "cancelled"},
            headers=admin_headers,
        ).status_code
        == 200
    )

    # Booking 2 takes the freed slot
    b2 = client.post(
        "/api/bookings",
        json={
            "resident_name": "Second Resident",
            "mobile_number": "9820202020",
            "ward_id": ward["id"],
            "tanker_id": tanker["id"],
            "delivery_date": target_date,
            "time_slot": "AFTERNOON",
            "capacity_litres": tanker["capacity_litres"],
            "delivery_address": "Plot 11, Sector 10, Kharghar",
        },
    )
    assert b2.status_code == 201

    # Trying to reactivate booking 1 must return 409 Conflict
    reactivate = client.patch(
        f"/api/admin/bookings/{b1_id}/status",
        json={"status": "confirmed"},
        headers=admin_headers,
    )
    assert reactivate.status_code == 409


# 15. Resident verification via booking reference + Geocode endpoint ward fallback
def test_resident_verify_by_booking_reference_and_geocode_fallback(client: TestClient):
    verify_res = client.post(
        "/api/auth/resident-verify",
        json={"mobile_number": "9876543210", "booking_reference": "SS-DEMO-0001"},
    )
    assert verify_res.status_code == 200
    token = verify_res.json()["access_token"]

    hist = client.get("/api/bookings/history", headers={"Authorization": f"Bearer {token}"})
    assert hist.status_code == 200
    assert hist.json()["total"] == 2

    # Geocode with unmatched nonsense address must gracefully fall back to ward center
    wards = client.get("/api/wards").json()
    ward = wards[0]
    geo = client.get(f"/api/geocode?q=zzzz-nonexistent-address-99999&ward_id={ward['id']}")
    assert geo.status_code == 200
    geo_body = geo.json()
    assert geo_body["fallback_used"] is True
    assert geo_body["latitude"] == ward["latitude"]
    assert geo_body["longitude"] == ward["longitude"]


# 16. Invalid tanker ID & tanker-ward mismatch rejected
def test_invalid_tanker_and_wrong_ward_tanker_rejected(client: TestClient):
    wards = client.get("/api/wards").json()
    ward1, ward2 = wards[0], wards[1]
    ward2_tankers = client.get(f"/api/tankers?ward_id={ward2['id']}").json()
    assert len(ward2_tankers) > 0

    # Non-existent tanker_id -> 404
    res_missing = client.post(
        "/api/bookings",
        json={
            "resident_name": "Tanker Check Resident",
            "mobile_number": "9876500001",
            "ward_id": ward1["id"],
            "tanker_id": 999999,
            "delivery_date": _future_date(14),
            "time_slot": "MORNING",
            "capacity_litres": 5000,
            "delivery_address": "Plot 1, Sector 10, Kharghar",
        },
    )
    assert res_missing.status_code == 404

    # Tanker from ward2 requested for ward1 -> 400
    res_wrong_ward = client.post(
        "/api/bookings",
        json={
            "resident_name": "Wrong Ward Tanker",
            "mobile_number": "9876500002",
            "ward_id": ward1["id"],
            "tanker_id": ward2_tankers[0]["id"],
            "delivery_date": _future_date(14),
            "time_slot": "MORNING",
            "capacity_litres": ward2_tankers[0]["capacity_litres"],
            "delivery_address": "Plot 2, Sector 10, Kharghar",
        },
    )
    assert res_wrong_ward.status_code == 400


# 17. Invalid and expired JWT tokens are rejected with 401
def test_invalid_and_expired_jwt_tokens_rejected(client: TestClient):
    from app.core.security import create_access_token

    malformed_headers = {"Authorization": "Bearer not.a.valid.jwt.token"}
    assert client.get("/api/admin/reports/daily", headers=malformed_headers).status_code == 401
    assert client.get("/api/bookings/history", headers=malformed_headers).status_code == 401

    expired_admin_token = create_access_token(
        subject="admin",
        role="admin",
        expires_minutes=-5,
    )
    expired_admin_headers = {"Authorization": f"Bearer {expired_admin_token}"}
    res_admin = client.get("/api/admin/reports/daily", headers=expired_admin_headers)
    assert res_admin.status_code == 401
    assert "expired" in res_admin.json()["detail"].lower()

    expired_res_token = create_access_token(
        subject="9876543210",
        role="resident",
        extra_claims={"mobile_number": "9876543210"},
        expires_minutes=-5,
    )
    res_hist = client.get(
        "/api/bookings/history",
        headers={"Authorization": f"Bearer {expired_res_token}"},
    )
    assert res_hist.status_code == 401
    assert "expired" in res_hist.json()["detail"].lower()


# 18. Database persists bookings across application & connection-pool restart
def test_booking_persists_across_app_restart(client: TestClient):
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session, sessionmaker

    from app.core.config import settings
    from app.database import get_db
    from app.main import app

    ward, tanker = _get_ward_and_tanker(client, "WARD-01")
    created = client.post(
        "/api/bookings",
        json={
            "resident_name": "Persistence Tester",
            "mobile_number": "9833445566",
            "ward_id": ward["id"],
            "tanker_id": tanker["id"],
            "delivery_date": _future_date(15),
            "time_slot": "EVENING",
            "capacity_litres": tanker["capacity_litres"],
            "delivery_address": "Plot 99, Sector 10, Kharghar, Navi Mumbai",
        },
    )
    assert created.status_code == 201
    booking_id = created.json()["booking"]["id"]
    booking_ref = created.json()["booking"]["booking_reference"]
    res_token = created.json()["resident_access_token"]

    # Simulate fresh application instance with a brand-new SQLAlchemy engine & session pool
    fresh_engine = create_engine(settings.TEST_DATABASE_URL, pool_pre_ping=True, future=True)
    FreshSession = sessionmaker(autocommit=False, autoflush=False, bind=fresh_engine, class_=Session)

    def fresh_get_db():
        db = FreshSession()
        try:
            yield db
        finally:
            db.close()

    prev_override = app.dependency_overrides.get(get_db)
    app.dependency_overrides[get_db] = fresh_get_db
    try:
        with TestClient(app) as restarted_client:
            fetched = restarted_client.get(
                f"/api/bookings/{booking_id}",
                headers={"Authorization": f"Bearer {res_token}"},
            )
            assert fetched.status_code == 200
            body = fetched.json()
            assert body["booking_reference"] == booking_ref
            assert body["resident_name"] == "Persistence Tester"
            assert body["sms_notification"]["mode"] == "MOCK"
            assert body["sms_notification"]["status"] == "SIMULATED_SENT"
    finally:
        if prev_override is not None:
            app.dependency_overrides[get_db] = prev_override
        fresh_engine.dispose()
