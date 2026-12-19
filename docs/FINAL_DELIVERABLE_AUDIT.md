# STACKSPLIT – Final Deliverable Audit Report

**Project:** Case Study No. 2 – STACKSPLIT – RESPONSIBILITY MAP FOR A WATER-TANKER BOOKING PORTAL  
**Authoritative Sources:** `Full Stack Development – I_Case Studies.pdf` (Page 2) & College Major Project Submission Guidelines  
**Audit Date:** 2026-12-19  
**Audit Scope:** Independent full-stack inspection, automated test execution, static analysis, database/concurrency/security verification, live browser demonstration, and submission readiness check.

---

## 1. Project Structure Result
**PASS.** Recursive audit confirmed clean three-tier directory separation:
- `frontend/`: React 18 + Vite + Tailwind CSS + Leaflet (`components/`, `hooks/`, `layouts/`, `pages/`, `services/`, `utils/`).
- `backend/`: FastAPI + Pydantic v2 + SQLAlchemy 2.0 (`core/`, `models/`, `routers/`, `schemas/`, `services/`, `tests/`, `seed.py`).
- `diagrams/`: All 6 academic diagram files intact (`three-tier-architecture.png/.drawio`, `responsibility-map.png/.drawio`, `availability-flow.png/.drawio`).
- `docs/`: `ASSIGNMENT_COMPLIANCE.md`, `FINAL_DELIVERABLE_AUDIT.md`, and 8 live verified screenshots in `docs/screenshots/`.
- `scripts/`: Tested macOS `start.sh` and `stop.sh` automation scripts.
- Hygiene fix applied: added `.mypy_cache/` and `.ruff_cache/` to `.gitignore` so linter caches are never pushed to GitHub. Verified `.env`, `backend/.venv`, `frontend/node_modules`, `frontend/dist`, `.pgdata`, `.logs`, and `.pids` are all git-ignored and no real secrets exist in tracked files.

## 2. Official Requirement Compliance
- **PDF Compulsory Technical & Documentation Requirements:** **15 / 15 PASS** (all 10 features, all 4 tasks, all 3 analytical questions, Deliverable 1 root `README.md` with exact title, rendered responsibility map, tech info, and outcomes).
- **College Submission Requirements #1–#3:** **PASS** (folder structure, root `README.md` with title/screenshots/requirements, bug-free verified execution).
- **PDF Deliverable 2 & College Requirement #4 (Public GitHub URL in LISA):** **MANUAL VERIFICATION REQUIRED** — intentionally not committed/pushed per change-control rules.

## 3. All Ten Feature Results

| # | Feature | Frontend | Backend / DB | Endpoint | Verification | Result |
|---|---|---|---|---|---|---|
| 1 | Booking form (date & ward) | `BookingPage.jsx`, `validators.js` | `wards.py`, `schemas/booking.py`, `wards` | `GET /api/wards`, `POST /api/bookings` | `pytest` (4 tests), `vitest` (4 tests), live browser | PASS |
| 2 | Tanker availability | `AvailabilityPage.jsx` | `availability.py`, `availability_service.py`, `tankers`, `bookings` | `GET /api/availability` | `pytest` + live browser Ward 1 & Ward 3 check | PASS |
| 3 | Delivery address map | `DeliveryMap.jsx` (Leaflet/OSM) | `geocode.py` (ward-center fallback), `wards` | `GET /api/geocode` | `vite build` + `pytest` fallback test + live map render | PASS |
| 4 | Delivery charge calculation | `BookingPage.jsx` (preview) | `pricing.py`, `pricing_service.py`, `pricing_rules` | `POST /api/calculate-charge`, `POST /api/bookings` | `pytest` tamper-resistance test + live ₹940.00 preview | PASS |
| 5 | SMS confirmation | `ConfirmationPage.jsx` | `sms_service.py` (MOCK), `notifications` | `POST /api/bookings` | `pytest` verifies `mode="MOCK"`, `status="SIMULATED_SENT"` | PASS |
| 6 | Booking history | `BookingHistoryPage.jsx` | `bookings.py`, `auth.py`, `bookings`, `residents` | `GET /api/bookings/history`, `POST /api/auth/resident-verify` | `pytest` (OTP, booking-ref, 401/403, empty, restart persistence) + live UI | PASS |
| 7 | Double-booking prevention | `AvailabilityPage.jsx`, `BookingPage.jsx` | `booking_service.py` (`SELECT FOR UPDATE`), `uq_active_tanker_date_slot` | `POST /api/bookings`, `PATCH /api/admin/bookings/{id}/status` | `pytest` sequential 409, concurrent `[201, 409]`, cancelled-reactivation 409 | PASS |
| 8 | Booking-successful message | `ConfirmationPage.jsx` | `bookings.py` (201 after commit) | `POST /api/bookings`, `GET /api/bookings/{id}` | `pytest` + live confirmation receipt screenshot | PASS |
| 9 | Admin daily booking report | `AdminDashboardPage.jsx` | `reports.py`, `report_service.py` | `GET /api/admin/reports/daily` | `pytest` (JSON, CSV, empty date, 401/403) + live UI | PASS |
| 10 | Mobile number validation | `validators.js` | `schemas/booking.py`, `ck_residents_valid_indian_mobile` | `POST /api/bookings`, `POST /api/auth/resident-otp/request` | `vitest` (4/4), `pytest` (6 invalid formats → 422), live UI | PASS |

## 4. Frontend Test Result
- Command: `cd frontend && npm test`
- Result: **PASS** — `Test Files 1 passed (1)`, `Tests 4 passed (4)` in `79ms`.

## 5. Backend Test Result
- Command: `cd backend && .venv/bin/pytest -v` (isolated `stacksplit_test_db`)
- Result: **PASS** — **`18 passed, 1 warning in 8.44s`** (all 20 required scenarios covered, including newly added tests for invalid/wrong-ward tanker, invalid/expired JWT tokens, and database persistence across restart).
- Static Checks: `mypy` (`Success: no issues found in 39 source files`), `ruff` (`All checks passed!`), `flake8` (`0` issues).

## 6. Build Result
- Command: `cd frontend && npm run build`
- Result: **PASS** — `1611 modules transformed`, built cleanly in `849ms` with zero errors.

## 7. Database Test Result
- Verified 7 PostgreSQL tables (`wards`, `tankers`, `residents`, `pricing_rules`, `bookings`, `notifications`, `users`), 80 constraints (`PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, `NOT NULL`, `CHECK`), and partial unique index `uq_active_tanker_date_slot`.
- Verified concurrent competing booking threads (`ThreadPoolExecutor`) produce strictly `[201, 409]`.
- Verified cancelling a booking frees the slot, while reactivating a cancelled booking into an occupied slot returns HTTP `409 Conflict`.
- Verified committed booking + notification records persist across a fresh SQLAlchemy engine/connection-pool restart (`test_booking_persists_across_app_restart`).

## 8. Security Review
- **Password hashing:** `bcrypt` (12 rounds) verified in `security.py`; zero plaintext passwords in DB.
- **JWT validation & expiry:** Signed HS256 tokens verified; malformed and expired tokens (`expires_minutes=-5`) rejected with HTTP `401 Unauthorized` (also fixed `expires_minutes=0` falsy edge case in `security.py`).
- **RBAC & data isolation:** Admin endpoints require `role == "admin"` (`401` unauthenticated, `403` resident/operator); resident booking history restricts queries strictly to the verified resident's `mobile_number` (`403` cross-resident).
- **Price integrity:** Client-submitted charge fields are ignored (`extra="ignore"`) and recomputed from `pricing_rules`.
- **Safe error responses:** Global exception handler returns generic HTTP `500` JSON without stack traces or credentials.
- **SMS transparency:** Development `MOCK` mode is explicitly labelled in API payloads, DB logs, UI badges, and `README.md`.

## 9. README and Diagrams Review
- Verified exact official title on line 1 of `README.md`.
- Verified all 14 relative Markdown links/images (6 diagram files in `diagrams/` + 8 live screenshots in `docs/screenshots/`) exist on disk and render cleanly.
- Verified Task 1–4 and Analytical Questions Q1–Q3 are complete, technically accurate, and consistent with the codebase.

## 10. Screenshots Available / Missing
- **All 11 recommended visual assets are present and verified:**
  - Diagrams (`diagrams/`): `three-tier-architecture.png`, `responsibility-map.png`, `availability-flow.png` (+ `.drawio` editable sources).
  - Live browser screenshots (`docs/screenshots/`): `01-home-page.png`, `02-availability-page.png`, `03-booking-form-map.png`, `04-booking-confirmation-mock-sms.png`, `05-booking-history.png`, `06-admin-daily-report.png`, `07-swagger-docs.png`, and newly captured `08-admin-login.png`.
- **Missing screenshots:** None (`0` missing).

## 11. Remaining Defects
- **Code/test/build defects:** None (`0` genuine defects).
- **Known documented academic limitations:** SMS operates in `MOCK` mode (`SIMULATED_SENT`); Nominatim geocoding falls back to ward coordinates if offline; mock OTP state is in-memory for local single-process development; Starlette emits one harmless third-party `StarletteDeprecationWarning` (`httpx` vs `httpx2`) during `pytest`.

## 12. Exact Manual Verification Steps
1. Run `./scripts/start.sh` on macOS and confirm all three URLs print cleanly.
2. Open `http://localhost:5173`, check ward availability, create one live booking, inspect the booking confirmation + simulated SMS notice, check Booking History, and sign in to `/admin/login` to test the Daily Report + CSV download.
3. Run `./scripts/stop.sh` and confirm clean shutdown.

## 13. GitHub Submission Readiness
**READY AFTER MANUAL CHECKS (Accept Pending Changes → Commit → Push Public Repo `STACKSPLIT` → Submit URL in LISA).** All local engineering, testing, security, diagram, screenshot, and documentation deliverables pass completely.
