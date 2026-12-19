# Case Study No. 2 – STACKSPLIT – RESPONSIBILITY MAP FOR A WATER-TANKER BOOKING PORTAL

> **Academic Programme:** MCA (2026–28) – ITM Skills University, School of Future Tech  
> **Subject:** Full Stack Development – I  
> **Topic:** Frontend vs Backend vs Database, Three-Tier Web Application Architecture  
> **Architecture Stack:** React.js (Vite + Tailwind CSS + Leaflet) &rarr; Python FastAPI &rarr; PostgreSQL

---

## 1. Project Overview

**STACKSPLIT** is a complete, runnable three-tier municipal web application built directly from **Case Study No. 2** of the official *Full Stack Development – I* assignment specification (`Full Stack Development – I_Case Studies.pdf`, Page 2).

A municipal corporation plans an online portal enabling residents in areas without piped water supply to book municipal water tankers. Beyond preparing the technical responsibility map for frontend, backend, and database developers, this repository provides a **working, tested full-stack implementation** demonstrating every architectural boundary in practice:

- **Presentation Layer (Browser / Frontend):** React.js + Vite + Tailwind CSS + Leaflet (OpenStreetMap).
- **Application Layer (Server / Backend):** Python + FastAPI + Pydantic + SQLAlchemy ORM + JWT RBAC.
- **Data Layer (Database):** PostgreSQL with ACID transactions, `CHECK` constraints, foreign keys, and a partial unique index to eliminate double booking.

---

## 2. Problem Statement (From Official Assignment PDF)

**Background / Scenario:**  
A municipal corporation plans a portal through which residents of areas without piped water supply can book water tankers. A team of interns has been asked to prepare the first technical note so that the work can be divided between frontend, backend, and database developers.

**Problem Statement:**  
Decide where each feature of the portal should be implemented—in the browser, on the server, in the database, or in more than one layer—and justify every decision.

**Rules:**  
- Every feature must be assigned to at least one layer.
- Any feature placed in more than one layer must carry an explicit justification (for example, validation performed on both the client and the server).
- Output must include a three-column responsibility table and a block diagram of the three-tier architecture with arrows labelled by the data exchanged.

---

## 3. Project Objectives

1. Clearly partition all **ten compulsory portal features** across Browser (Frontend), Server (Backend), and Database layers.
2. Demonstrate real three-tier separation of concerns with working React, FastAPI, and PostgreSQL source code.
3. Enforce server-side security invariants—authoritative delivery-charge computation, independent input validation, double-booking prevention via database locking and constraints, and protected admin reporting.
4. Provide clear, MCA-level technical documentation answering all four assignment tasks and all three analytical questions.

---

## 4. Features Implemented

### A. Compulsory Assignment Features (All 10 from PDF)

| # | Compulsory PDF Feature | Implementation Highlights |
|---|---|---|
| 1 | **Booking form with date and ward selection** | React controlled form (`BookingPage.jsx`) populated live from `GET /api/wards`, blocking past dates on both client (`min=today`) and server (`Pydantic`). |
| 2 | **Checking tanker availability** | `AvailabilityPage.jsx` queries `GET /api/availability` with `ward_id`, `date`, `time_slot`, and optional `capacity`; FastAPI filters PostgreSQL `tankers` against non-cancelled `bookings`. |
| 3 | **Showing a map of the delivery address** | Interactive Leaflet + OpenStreetMap component (`DeliveryMap.jsx`) with click/drag delivery pin and optional `GET /api/geocode` proxy featuring graceful ward-center fallback without leaking resident PII. |
| 4 | **Calculating the delivery charge** | Authoritative backend calculation (`POST /api/calculate-charge` & `pricing_service.py`) reading official tariff slabs from PostgreSQL `pricing_rules` and ward depot distances; any client-submitted price is ignored. |
| 5 | **Sending an SMS confirmation** | Pluggable backend `sms_service.py` operating in **MOCK SMS mode** (`SIMULATED_SENT`), clearly labelled as simulated and persisted in the PostgreSQL `notifications` audit table. |
| 6 | **Storing booking history** | Durable relational persistence in PostgreSQL `bookings` & `residents`, exposed through `GET /api/bookings/history` behind controlled resident mobile verification (simulated OTP or booking reference) and admin JWT access. |
| 7 | **Preventing double booking of the same tanker** | Multi-layer defense: transactional `SELECT ... FOR UPDATE` row locking in `booking_service.py` + PostgreSQL partial unique index `uq_active_tanker_date_slot` returning **HTTP 409 Conflict** on sequential or concurrent collisions. |
| 8 | **Showing a "booking successful" message** | `ConfirmationPage.jsx` displays the booking reference, tanker details, charge breakdown, map pin, and simulated SMS status **only after** FastAPI returns `201 Created` following a committed PostgreSQL transaction. |
| 9 | **Daily booking report for the admin** | JWT-protected `GET /api/admin/reports/daily?date=YYYY-MM-DD` aggregating total, confirmed, pending, completed, and cancelled bookings, ward breakdown, day revenue, and CSV download (`format=csv`). |
| 10 | **Validating the mobile number** | Dual-layer Indian mobile validation (`^[6-9]\d{9}$`): instant client feedback in `validators.js`, independent Pydantic enforcement in `schemas/booking.py`, and PostgreSQL `CHECK` constraint on `residents`. |

### B. Additional Implementation Enhancements (Clearly Separated from Compulsory Scope)

> The following enhancements were added as engineering decisions to make STACKSPLIT a realistic municipal service portal without altering or contradicting the official Case Study No. 2 requirements:

- **Role-Based Admin Authentication (JWT + bcrypt):** Protects all `/api/admin/*` endpoints (`POST /api/auth/login`).
- **Tanker Fleet Management UI & API:** Admins can view, register, reassign wards, set maintenance/available status, or disable tankers (`/admin/tankers`).
- **Ward Management UI & API:** Admins can add wards, configure depot distances/coordinates, and activate or deactivate wards (`/admin/wards`).
- **CSV Export on Daily Booking Report:** One-click UTF-8 CSV download for municipal record keeping.
- **Docker Compose Setup (`docker-compose.yml`):** Portable PostgreSQL setup for macOS, Linux, and Windows.

---

## 5. Technology Stack (Task 4 – Recommendation & Justification)

| Architectural Tier | Recommended Technology | Technical Justification (Task 4) |
|---|---|---|
| **Presentation Layer (Browser / Frontend)** | **React.js** (with Vite, Tailwind CSS & Leaflet) | Component-based state management makes interactive booking forms, instant field validation, OpenStreetMap embedding, and responsive admin tables clean, modular, and fast to maintain. |
| **Application Layer (Server / Backend)** | **Python FastAPI** (with Pydantic & SQLAlchemy) | High-performance ASGI framework with built-in Pydantic request/response validation, automatic OpenAPI/Swagger documentation (`/docs`), clean dependency injection for JWT RBAC, and seamless PostgreSQL transaction handling. |
| **Data Layer (Database)** | **PostgreSQL** | ACID-compliant relational database offering foreign keys, `CHECK` constraints, row-level `SELECT ... FOR UPDATE` locking, and partial unique indexes (`WHERE status != 'cancelled'`) essential for guaranteeing zero tanker double bookings. |

**Diagramming & Documentation Tools (PDF Tech Info):**
- **Three-Tier Architecture & Flow Diagrams:** Designed as editable **draw.io** (`.drawio` mxGraph XML) source files in `diagrams/` and rendered to high-resolution PNG diagrams using Python (`matplotlib`).
- **Responsibility Tables:** Standard GitHub-Flavored Markdown tables plus rendered visual matrix (`diagrams/responsibility-map.png`).

---

## 6. Three-Tier Architecture & Diagram (Task 2 & Output Rules)

STACKSPLIT strictly enforces three-tier separation:

1. **Presentation Layer (React.js – Browser):** Handles UI rendering, form interactivity, map tile visualization (Leaflet + OpenStreetMap), instant client-side validation feedback, and API calls via `fetch()`. It never connects directly to PostgreSQL and never serves as the source of truth for pricing or booking locks.
2. **Application Layer (FastAPI – Server):** Exposes RESTful JSON endpoints, independently validates every request, executes business logic (availability filtering, tariff calculation, double-booking lock acquisition, mock SMS dispatch, daily report aggregation), and enforces JWT role-based access control.
3. **Data Layer (PostgreSQL – Database):** Persists all seven normalized relational tables (`wards`, `tankers`, `residents`, `pricing_rules`, `bookings`, `notifications`, `users`) and enforces data integrity at rest via constraints and ACID transactions.

### Block Diagram of the Three-Tier Architecture (Arrows Labelled by Data Exchanged)

![STACKSPLIT Three-Tier Web Application Architecture](diagrams/three-tier-architecture.png)

*Editable draw.io source:* [`diagrams/three-tier-architecture.drawio`](diagrams/three-tier-architecture.drawio)

---

## 7. Rendered Responsibility Map & Responsibility Tables (Task 1 & Deliverable Screenshot)

### Visual Responsibility Map of All Ten Portal Features

![STACKSPLIT Ten-Feature Responsibility Map](diagrams/responsibility-map.png)

*Editable draw.io source:* [`diagrams/responsibility-map.drawio`](diagrams/responsibility-map.drawio)

### Compulsory Three-Column Responsibility Table (PDF Output Rule)

| Browser / Frontend (React.js) | Server / Backend (Python FastAPI) | Database (PostgreSQL) |
|---|---|---|
| 1. Booking form UI (date picker, ward dropdown, slot & capacity inputs) | 1. Independent server-side validation of booking form fields & date | 1. Supplies active `wards` catalog |
| 2. Availability filter UI & rendered tanker cards | 2. Availability checking business logic (`GET /api/availability`) | 2. Stores `tankers` and `bookings` records queried for availability |
| 3. Interactive delivery address map (Leaflet + OpenStreetMap) | 3. Optional street-to-coordinate geocode proxy with ward fallback | 3. Stores ward center coordinates & confirmed booking pin coordinates |
| 4. Displays estimated & itemized delivery charge breakdown | 4. Authoritative delivery charge calculation (`POST /api/calculate-charge`) | 4. Stores official tariff slabs (`pricing_rules`) & ward depot distances |
| 5. Displays SMS confirmation status & simulated mode badge | 5. Dispatches SMS confirmation via pluggable service (MOCK mode in dev) | 5. Stores SMS delivery audit logs in `notifications` table |
| 6. Displays resident booking history with status/ward filters | 6. Enforces resident verification / admin RBAC & retrieves authorized records | 6. Persists durable booking history in `bookings` & `residents` tables |
| 7. Disables booked tankers & surfaces HTTP 409 conflict alerts | 7. Acquires row-level locks (`SELECT FOR UPDATE`) & enforces conflict rules | 7. Enforces ACID transactions & partial unique index preventing double booking |
| 8. Displays "Booking Successful" confirmation receipt screen | 8. Returns HTTP `201 Created` confirmation only after DB commit succeeds | 8. Atomically commits booking and notification records |
| 9. Renders Admin Dashboard KPIs, daily report table & CSV download | 9. JWT-protected admin aggregation (`GET /api/admin/reports/daily`) | 9. Supplies indexed date-filtered bookings and ward records |
| 10. Instant 10-digit Indian mobile number regex validation (UX) | 10. Independent Pydantic mobile number regex validation (Security) | 10. Database `CHECK` constraint enforcing mobile number format |

### Task 1: Detailed Feature-by-Feature Responsibility Table with One-Line Justifications

| # | Portal Feature | Frontend | Backend | Database | One-Line Justification |
|---|---|---|---|---|---|
| 1 | **Booking form with date and ward selection** | Yes (UI & client validation) | Yes (authoritative validation) | Supplies active wards | Dual-layer: Browser delivers smooth interactive form UX while the server guarantees valid dates and active wards even if client code is bypassed. |
| 2 | **Checking tanker availability** | Displays results | Checks availability | Stores tanker & booking data | Three-tier: Frontend captures filters, backend executes live slot-conflict logic, and PostgreSQL holds the single source of truth for tankers and bookings. |
| 3 | **Showing a map of the delivery address** | Displays map (Leaflet + OSM) | Optional geocoding proxy | Stores ward/pin coordinates | Map tile rendering and marker dragging belong in the browser for interactivity, while an optional backend proxy avoids leaking PII and provides a ward fallback. |
| 4 | **Calculating the delivery charge** | Displays charge breakdown | Calculates final charge | Stores pricing configuration | Frontend previews transparent charges for residents, while the backend authoritatively computes the final fee from DB tariffs to prevent client price tampering. |
| 5 | **Sending an SMS confirmation** | Displays status | Sends notification (MOCK) | Stores notification status | SMS dispatch must run on the server to protect telecom API credentials and log every confirmation attempt durably in the database. |
| 6 | **Storing booking history** | Displays records | Retrieves authorized records | Stores records | PostgreSQL provides persistent history storage while FastAPI enforces controlled access so residents can view only their own bookings. |
| 7 | **Preventing double booking of the same tanker** | Displays conflict result | Enforces booking rules & locks | Transactions & unique constraint | Concurrent booking requests cannot be coordinated in separate browsers; backend row locks and a PostgreSQL unique index guarantee atomic slot exclusivity. |
| 8 | **Showing a "booking successful" message** | Displays confirmation | Confirms committed transaction | Stores booking | The browser renders the success confirmation only after the backend verifies that the PostgreSQL transaction committed cleanly. |
| 9 | **Daily booking report for the admin** | Displays report & CSV export | Aggregates protected report | Supplies booking data | Server-side aggregation behind JWT admin authorization prevents exposing bulk citizen records directly to unauthorized browser clients. |
| 10 | **Validating the mobile number** | Immediate UX feedback | Independent validation | Storage `CHECK` constraint | Dual-layer validation gives zero-latency user feedback in the browser while ensuring invalid data can never bypass the API into PostgreSQL. |

---

## 8. Availability-Check Data Flow Trace (Task 2 – Feature 2)

![Feature 2 Tanker Availability Data Flow](diagrams/availability-flow.png)

*Editable draw.io source:* [`diagrams/availability-flow.drawio`](diagrams/availability-flow.drawio)

**Step-by-step data trace for checking tanker availability:**

1. **Browser (React `AvailabilityPage.jsx`):** The resident chooses Ward (`ward_id=1`), Delivery Date (`2026-12-20`), Time Slot (`MORNING`), and optional Capacity, then triggers `GET /api/availability?ward_id=1&date=2026-12-20&time_slot=MORNING`.
2. **Server Validation (FastAPI `routers/availability.py` & `services/availability_service.py`):** FastAPI parses and validates query parameters—ensuring `ward_id > 0`, `time_slot` is one of `MORNING | AFTERNOON | EVENING`, and `date >= today` (returning HTTP `400`/`422` if invalid).
3. **Database Query A (PostgreSQL `wards` & `tankers`):** SQLAlchemy queries the active ward and all active tankers assigned to `ward_id=1`.
4. **Database Query B (PostgreSQL `bookings`):** SQLAlchemy queries `SELECT tanker_id FROM bookings WHERE delivery_date = :date AND time_slot = :slot AND status != 'cancelled'` to identify tankers already committed in that slot.
5. **Server Assembly & Pricing Enrichment:** FastAPI classifies each ward tanker as `AVAILABLE`, `BOOKED`, or `UNAVAILABLE` (e.g., maintenance) and attaches the official server-calculated `estimated_total_charge` from `pricing_rules`.
6. **JSON Response & UI Render:** FastAPI returns HTTP `200 OK` JSON; React displays each tanker card with status badges and activates the **"Book This Tanker"** button exclusively on `AVAILABLE` tankers.

---

## 9. Two Features Insecure If Implemented Only on the Frontend (Task 3)

### 1. Calculating the Delivery Charge (Feature 4)
- **Risk if Frontend-Only:** All JavaScript running in a user's browser is fully visible and editable via Browser DevTools, network proxies (e.g., Burp Suite), or direct `curl`/Postman calls. A malicious user could modify the calculated charge from ₹1,040 to ₹1 (or ₹0) before submitting the booking request, causing direct financial loss to the municipal corporation and inconsistent billing records.
- **How STACKSPLIT Prevents It:** `BookingCreateRequest` ignores client-supplied charge fields (`extra="ignore"`), and `booking_service.py` always invokes `calculate_delivery_charge()` on the FastAPI server using official tariff rules stored in PostgreSQL `pricing_rules`. Verified by `test_delivery_charge_calculation_and_tamper_resistance`.

### 2. Preventing Double Booking of the Same Tanker (Feature 7)
- **Risk if Frontend-Only:** Even if the UI hides or disables an already-booked tanker when the page loads, two residents opening the portal at the same moment will both see Tanker `TNK-01` as "Available" and click "Confirm Booking" simultaneously (a classic **Time-of-Check to Time-of-Use / TOCTOU race condition**). Additionally, an attacker can send a raw `POST /api/bookings` request with any `tanker_id` completely bypassing the React UI, causing operational chaos where one physical tanker is promised to two addresses at the same time.
- **How STACKSPLIT Prevents It:** `booking_service.py` locks the target tanker row inside a PostgreSQL transaction using `SELECT ... FOR UPDATE`, re-checks availability, and backs it up with a database-level partial unique index (`uq_active_tanker_date_slot` on `(tanker_id, delivery_date, time_slot) WHERE status != 'cancelled'`), returning **HTTP 409 Conflict** to the losing request. Verified by `test_duplicate_booking_prevention_sequential_and_concurrent`.

*(Note: Feature 9 – Daily Booking Report for the Admin would also be severely insecure if protected only via frontend route hiding, because anyone could still call the backend report endpoint directly without server-side JWT role enforcement.)*

---

## 10. Analytical Questions (Official PDF Q1, Q2 & Q3)

### Q1. Why should the delivery charge be calculated on the server even if it is also displayed in the browser?
Displaying the delivery charge in the browser is essential for **user transparency and usability** so residents know the cost before confirming a booking. However, the browser is an **untrusted execution environment**: any user can inspect or tamper with frontend JavaScript variables, DOM elements, or outgoing HTTP JSON payloads using DevTools or API clients. Calculating the authoritative delivery charge on the **server** using database-stored tariff slabs guarantees:
1. **Tamper resistance:** Modified browser values are ignored.
2. **Single source of truth:** When municipal rates or depot distances change in `pricing_rules`, every client immediately receives updated authoritative pricing without stale cached JavaScript bundles causing undercharging.
3. **Auditability:** Stored invoices in PostgreSQL (`base_charge`, `distance_charge`, `slot_surcharge`, `total_charge`) always reconcile with official municipal tariffs.

### Q2. Explain why mobile-number validation is commonly performed in both the browser and the server.
Performing mobile-number validation in **both layers** satisfies two distinct engineering goals—**usability** and **security/data integrity**:
- **Browser / Frontend Validation (Usability & Performance):** Gives instant, field-level feedback as the resident types (e.g., catching a 9-digit typo or invalid starting digit before form submission), reducing user frustration and eliminating wasted network round trips.
- **Server / Backend Validation (Security & Integrity):** Frontend validation can be trivially bypassed by disabling JavaScript, editing the DOM, or calling `POST /api/bookings` directly with `curl` or a mobile client. Independent Pydantic validation on FastAPI (reinforced by a PostgreSQL `CHECK` constraint `^[6-9][0-9]{9}$`) guarantees that malformed phone numbers can never corrupt the `residents` table or break downstream SMS dispatch.

### Q3. How would the architecture change if the corporation also wanted an Android app that uses the same data?
Because STACKSPLIT is built as a **decoupled three-tier architecture** where all business logic, validation, pricing, authentication, and database access reside in the **FastAPI REST API** (Tier 2) backed by **PostgreSQL** (Tier 3), **no changes are required to the Database tier and minimal to zero structural changes are needed in the Backend tier**:
- **Tier 1 (Presentation Layer) expands horizontally:** A native Android app (Kotlin/Jetpack Compose) or cross-platform client (Flutter/React Native) is added alongside the React web portal as a second presentation client.
- **Tier 2 (Application Layer) is reused directly:** Both the React web portal and the Android app consume the exact same REST JSON endpoints (`/api/wards`, `/api/availability`, `/api/calculate-charge`, `/api/bookings`, `/api/bookings/history`, `/api/auth/login`) over HTTPS with Bearer JWT authentication.
- **Tier 3 (Data Layer) remains unified:** Bookings made on Android immediately block the same tanker slot on the web portal (and vice versa) because both share the same PostgreSQL transactions and partial unique index.
- **Minor operational additions for mobile scale:** Versioned API prefixes (e.g., `/api/v1/`), refresh tokens for longer mobile sessions, push notifications (FCM) alongside SMS, and rate limiting.

---

## 11. Database Design

PostgreSQL relational schema defined via SQLAlchemy 2.0 ORM (`backend/app/models/`):

| Table | Primary Key | Key Columns & Constraints | Purpose |
|---|---|---|---|
| `wards` | `id` | `code` (UNIQUE), `name`, `zone`, `distance_km >= 0`, `latitude`, `longitude`, `is_active` | Municipal wards, depot distance for pricing, and map fallback centers |
| `tankers` | `id` | `tanker_code` (UNIQUE), `registration_number` (UNIQUE), `capacity_litres > 0`, `ward_id` (FK &rarr; `wards.id`), `status` (`available`/`maintenance`/`inactive`), `is_active` | Municipal tanker fleet assigned to wards |
| `residents` | `id` | `full_name`, `mobile_number` (UNIQUE, `CHECK (mobile_number ~ '^[6-9][0-9]{9}$')`) | Resident directory with DB-level mobile format enforcement |
| `pricing_rules` | `id` | `capacity_litres` (UNIQUE), `base_charge`, `per_km_rate`, `evening_slot_surcharge`, `is_active` | Server-authoritative tariff slabs |
| `bookings` | `id` | `booking_reference` (UNIQUE), `resident_id` (FK), `ward_id` (FK), `tanker_id` (FK), `delivery_date`, `time_slot`, `total_charge`, `status`, **Partial Unique Index `uq_active_tanker_date_slot` on `(tanker_id, delivery_date, time_slot) WHERE status != 'cancelled'`** | Core bookings ledger with database-enforced double-booking protection |
| `notifications` | `id` | `booking_id` (FK &rarr; `bookings.id`), `recipient_mobile`, `channel`, `mode` (`MOCK`), `status` (`SIMULATED_SENT`), `provider_reference`, `message` | Audit trail for SMS confirmations |
| `users` | `id` | `username` (UNIQUE), `email` (UNIQUE), `hashed_password` (bcrypt), `role` (`admin`/`operator`), `is_active` | Administrative authentication & RBAC |

---

## 12. API Endpoint Documentation

Interactive Swagger UI is automatically served at `http://127.0.0.1:8000/docs`.

| Method | Endpoint | Access | Status Codes | Description |
|---|---|---|---|---|
| `GET` | `/api/health` | Public | `200` | Verifies FastAPI & PostgreSQL health + SMS mode |
| `GET` | `/api/wards` | Public | `200` | Lists active municipal wards |
| `GET` | `/api/admin/wards` | Admin JWT | `200, 401, 403` | Lists all wards (active & inactive) |
| `POST` | `/api/admin/wards` | Admin JWT | `201, 401, 403, 409, 422` | Creates a new ward |
| `PUT` | `/api/admin/wards/{ward_id}` | Admin JWT | `200, 401, 403, 404` | Updates ward details or active flag |
| `GET` | `/api/tankers` | Public | `200` | Lists active tankers (optional `?ward_id=`) |
| `GET` | `/api/admin/tankers` | Admin JWT | `200, 401, 403` | Lists full tanker fleet |
| `POST` | `/api/admin/tankers` | Admin JWT | `201, 401, 403, 404, 409, 422` | Registers a new water tanker |
| `PUT` | `/api/admin/tankers/{tanker_id}` | Admin JWT | `200, 401, 403, 404, 409` | Updates tanker status, ward, or driver |
| `GET` | `/api/availability` | Public | `200, 400, 404, 422` | Checks live tanker availability (`ward_id`, `date`, `time_slot`, optional `capacity`) |
| `GET` | `/api/pricing-rules` | Public | `200` | Lists official municipal tariff slabs |
| `POST` | `/api/calculate-charge` | Public | `200, 400, 404, 422` | Computes authoritative server-side delivery charge breakdown |
| `GET` | `/api/geocode` | Public | `200` | Street/area geocoding via OSM Nominatim with ward-center fallback |
| `POST` | `/api/bookings` | Public | `201, 400, 404, 409, 422` | Atomically reserves tanker, computes fee, logs MOCK SMS & returns resident token |
| `GET` | `/api/bookings/history` | Resident / Admin JWT | `200, 401, 403` | Retrieves resident's own bookings (or filtered all bookings for admin) |
| `GET` | `/api/bookings/{booking_id}` | Resident / Admin JWT | `200, 401, 403, 404` | Retrieves single confirmed booking receipt |
| `PATCH` | `/api/admin/bookings/{booking_id}/status` | Admin JWT | `200, 401, 403, 404, 409` | Updates booking status (`confirmed`/`pending`/`completed`/`cancelled`); returns `409` if reactivating conflicts with another active booking |
| `POST` | `/api/auth/login` | Public | `200, 401` | Authenticates admin/operator and returns Bearer JWT |
| `POST` | `/api/auth/resident-otp/request` | Public | `200, 422` | Generates simulated 6-digit OTP (MOCK mode) for resident history access |
| `POST` | `/api/auth/resident-verify` | Public | `200, 401, 422` | Verifies resident via simulated OTP or booking reference and returns scoped JWT |
| `GET` | `/api/admin/dashboard` | Admin JWT | `200, 401, 403` | Returns dashboard KPIs & recent bookings |
| `GET` | `/api/admin/reports/daily` | Admin JWT | `200, 401, 403` | Generates daily booking report (`?date=YYYY-MM-DD`, `&format=csv` optional) |

---

## 13. Project Directory Structure

```text
STACKSPLIT/
├── backend/
│   ├── app/
│   │   ├── core/
│   │   │   ├── config.py              # Pydantic environment settings
│   │   │   └── security.py            # bcrypt hashing, JWT tokens, RBAC dependencies
│   │   ├── models/
│   │   │   ├── booking.py             # Booking ORM + partial unique index
│   │   │   ├── notification.py        # MOCK SMS notification log ORM
│   │   │   ├── pricing_rule.py        # Official municipal tariff slabs
│   │   │   ├── resident.py            # Resident ORM + CHECK mobile regex
│   │   │   ├── tanker.py              # Tanker fleet ORM
│   │   │   ├── user.py                # Admin/Operator accounts ORM
│   │   │   └── ward.py                # Municipal wards ORM
│   │   ├── routers/
│   │   │   ├── auth.py                # Admin login + resident verification
│   │   │   ├── availability.py        # Feature 2 availability API
│   │   │   ├── bookings.py            # Features 1, 6, 7, 8, 10 bookings API
│   │   │   ├── geocode.py             # Feature 3 OSM Nominatim proxy + fallback
│   │   │   ├── health.py              # Health check endpoint
│   │   │   ├── pricing.py             # Feature 4 server-side charge calculation
│   │   │   ├── reports.py             # Feature 9 admin daily report & CSV export
│   │   │   ├── tankers.py             # Tanker listing & admin CRUD
│   │   │   └── wards.py               # Ward listing & admin CRUD
│   │   ├── schemas/                   # Pydantic v2 request/response schemas
│   │   ├── services/                  # Business logic (availability, pricing, booking, SMS, reports)
│   │   ├── database.py                # SQLAlchemy engine & session dependency
│   │   ├── main.py                    # FastAPI app, CORS, error handler, routers
│   │   └── seed.py                    # Idempotent realistic municipal seed script
│   ├── tests/
│   │   ├── conftest.py                # Isolated stacksplit_test_db fixtures
│   │   └── test_api.py                # 18 automated end-to-end backend tests
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/                # DeliveryMap (Leaflet), AdminNav, StatusBadge, LoadingSpinner
│   │   ├── hooks/                     # useAuth hook
│   │   ├── layouts/                   # MainLayout (navbar + footer)
│   │   ├── pages/                     # Home, Availability, Booking, Confirmation, History, Admin*
│   │   ├── services/                  # Centralized REST API client (api.js)
│   │   ├── utils/                     # Client validators, formatters, Vitest unit tests
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js
├── diagrams/
│   ├── responsibility-map.png         # Rendered 10-feature responsibility map
│   ├── responsibility-map.drawio      # Editable draw.io source
│   ├── three-tier-architecture.png    # Rendered 3-tier block diagram
│   ├── three-tier-architecture.drawio # Editable draw.io source
│   ├── availability-flow.png          # Rendered Feature 2 trace diagram
│   └── availability-flow.drawio       # Editable draw.io source
├── docs/
│   ├── ASSIGNMENT_COMPLIANCE.md       # Requirement-by-requirement PDF compliance tracker
│   ├── FINAL_DELIVERABLE_AUDIT.md     # Complete final deliverable audit report
│   └── screenshots/                   # 8 verified live browser UI screenshots
├── scripts/
│   ├── start.sh                       # One-command macOS startup (PostgreSQL + FastAPI + React)
│   └── stop.sh                        # Safe macOS shutdown script
├── docker-compose.yml                 # PostgreSQL 16 Docker Compose service
├── .env.example                       # Safe environment variable template
├── .gitignore
└── README.md
```

---

## 14. Installation, Environment & Local Execution (macOS)

### Prerequisites
- **Python 3.11+** (tested on Python 3.14.6)
- **Node.js 20+** and **npm**
- **Docker** (Colima / Docker Desktop) **OR** local **PostgreSQL 16/18** (`brew install postgresql@18`)

### Quick One-Command Start / Stop (macOS)

After installing dependencies once (`backend/.venv` and `frontend/node_modules`), start or stop the entire three-tier stack (PostgreSQL + FastAPI + React/Vite) with a single command:

```bash
# Start PostgreSQL (Docker Compose or local fallback), seed DB, FastAPI, and React:
./scripts/start.sh

# Stop React, FastAPI, and PostgreSQL safely:
./scripts/stop.sh
```

Runtime logs are written to `.logs/` (`backend.log`, `frontend.log`, `postgres.log`, `seed.log`), which is git-ignored.

### Manual Step-by-Step Setup

### Step 1: Configure Environment Variables
```bash
cp .env.example .env
```
Update `JWT_SECRET_KEY` or database credentials in `.env` if needed. (`.env` is git-ignored and never committed.)

### Step 2: Start PostgreSQL Database

**Option A – Using Docker Compose (Recommended when Docker daemon is running):**
```bash
docker compose up -d
# Create isolated test database inside the container:
docker exec -it stacksplit_postgres psql -U stacksplit -d stacksplit_db -c "CREATE DATABASE stacksplit_test_db;"
```

**Option B – Using Local Homebrew PostgreSQL on macOS (Port 5434, avoids conflict with port 5432):**
```bash
initdb -D .pgdata -U postgres --auth=trust --encoding=UTF8
pg_ctl -D .pgdata -l .pgdata/postgres.log -o "-p 5434 -k /tmp" start
psql -h 127.0.0.1 -p 5434 -U postgres -c "CREATE ROLE stacksplit WITH LOGIN PASSWORD 'stacksplit_dev_pass' CREATEDB;"
psql -h 127.0.0.1 -p 5434 -U postgres -c "CREATE DATABASE stacksplit_db OWNER stacksplit;"
psql -h 127.0.0.1 -p 5434 -U postgres -c "CREATE DATABASE stacksplit_test_db OWNER stacksplit;"
```

### Step 3: Set Up & Start FastAPI Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Initialize tables, constraints, partial unique index, and realistic seed data:
python -m app.seed

# Start FastAPI server (http://127.0.0.1:8000):
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Step 4: Set Up & Start React Frontend (New Terminal)
```bash
cd frontend
npm install
npm run dev
```

### Local Application URLs
- **Frontend Portal:** `http://localhost:5173`
- **Backend REST API:** `http://127.0.0.1:8000`
- **Swagger / OpenAPI Docs:** `http://127.0.0.1:8000/docs`

### Demo Credentials (Local Seed Only)
- **Admin Login (`/admin/login`):** Username `admin` | Password `Admin@StackSplit2026`
- **Operator Account (Non-Admin RBAC Test):** Username `operator` | Password `Operator@StackSplit2026`
- **Sample Seeded Resident (Booking History):** Mobile `9876543210` | Booking Ref `SS-DEMO-0001` (or click **Generate Mock OTP**)

---

## 15. Testing Instructions & Actual Test Results

### Run Automated Backend Tests (Isolated `stacksplit_test_db`)
```bash
cd backend
.venv/bin/pytest -v
```

**Actual Verified Pytest Output (`18 passed in 8.44s`):**
```text
tests/test_api.py::test_health_endpoint PASSED                                              [  5%]
tests/test_api.py::test_valid_booking_and_mock_sms_status PASSED                            [ 11%]
tests/test_api.py::test_missing_required_fields PASSED                                      [ 16%]
tests/test_api.py::test_invalid_mobile_numbers_rejected_on_server PASSED                    [ 22%]
tests/test_api.py::test_invalid_ward_returns_404 PASSED                                     [ 27%]
tests/test_api.py::test_past_delivery_date_rejected PASSED                                  [ 33%]
tests/test_api.py::test_availability_check_and_no_available_tankers PASSED                  [ 38%]
tests/test_api.py::test_delivery_charge_calculation_and_tamper_resistance PASSED            [ 44%]
tests/test_api.py::test_booking_history_controlled_access_and_empty_state PASSED            [ 50%]
tests/test_api.py::test_duplicate_booking_prevention_sequential_and_concurrent PASSED       [ 55%]
tests/test_api.py::test_admin_daily_report_and_empty_date PASSED                            [ 61%]
tests/test_api.py::test_unauthorized_admin_access_blocked PASSED                            [ 66%]
tests/test_api.py::test_admin_ward_tanker_crud_and_invalid_requests PASSED                  [ 72%]
tests/test_api.py::test_reactivating_cancelled_booking_collision_returns_409 PASSED         [ 77%]
tests/test_api.py::test_resident_verify_by_booking_reference_and_geocode_fallback PASSED    [ 83%]
tests/test_api.py::test_invalid_tanker_and_wrong_ward_tanker_rejected PASSED                [ 88%]
tests/test_api.py::test_invalid_and_expired_jwt_tokens_rejected PASSED                      [ 94%]
tests/test_api.py::test_booking_persists_across_app_restart PASSED                          [100%]
======================== 18 passed, 1 warning in 8.44s =========================
```

### Run Frontend Unit Tests & Production Build
```bash
cd frontend
npm test
npm run build
```

**Actual Verified Output:**
```text
✓ src/utils/validators.test.js (4) — Test Files 1 passed (1), Tests 4 passed (4) in 79ms
✓ vite build — 1611 modules transformed, built in 849ms (dist/assets/index-*.js + css)
```

---

## 16. Application Screenshots (Live Verified Captures)

The compulsory rendered architecture and responsibility diagrams are embedded in Sections 6, 7, and 8 (`diagrams/three-tier-architecture.png`, `diagrams/responsibility-map.png`, `diagrams/availability-flow.png`).

Below are real live browser captures of the running STACKSPLIT application (`http://localhost:5173` & `http://127.0.0.1:8000/docs`) backed by FastAPI and PostgreSQL:

### 1. Public Home Page (Live Municipal Service Status)
![STACKSPLIT Home Page](docs/screenshots/01-home-page.png)

### 2. Checking Tanker Availability (Feature 2 – Live Slot Status)
![STACKSPLIT Availability Page](docs/screenshots/02-availability-page.png)

### 3. Resident Booking Form, OpenStreetMap Pin & Server Charge Breakdown (Features 1, 3, 4 & 10)
![STACKSPLIT Booking Form and Delivery Map](docs/screenshots/03-booking-form-map.png)

### 4. Booking Confirmation & Simulated MOCK SMS Status (Features 5 & 8)
![STACKSPLIT Booking Confirmation and Mock SMS](docs/screenshots/04-booking-confirmation-mock-sms.png)

### 5. Controlled Resident Booking History (Feature 6)
![STACKSPLIT Booking History](docs/screenshots/05-booking-history.png)

### 6. Admin Login (`/admin/login`)
![STACKSPLIT Admin Login](docs/screenshots/08-admin-login.png)

### 7. Admin Dashboard & Daily Booking Report with CSV Export (Feature 9)
![STACKSPLIT Admin Daily Report](docs/screenshots/06-admin-daily-report.png)

### 8. FastAPI Interactive Swagger API Documentation (`/docs`)
![STACKSPLIT Swagger API Docs](docs/screenshots/07-swagger-docs.png)

---

## 17. Limitations & Honest Engineering Notes

1. **Simulated SMS Gateway (`MOCK` Mode):** To avoid paid telecom dependencies in an academic environment, SMS confirmations and resident history OTPs run in `MOCK` mode (`status="SIMULATED_SENT"`). Every message is clearly labelled `[SIMULATED SMS]` and logged in PostgreSQL `notifications`. The provider pattern (`BaseSmsProvider` in `backend/app/services/sms_service.py`) is ready for live Twilio or MSG91 integration.
2. **OpenStreetMap Nominatim Geocoding:** Public Nominatim geocoding depends on internet connectivity and rate limits. When unavailable or unmatched, `GET /api/geocode` safely falls back to the selected ward's coordinates stored in PostgreSQL and notifies the resident to adjust the draggable pin.
3. **Resident OTP Storage:** Mock verification OTPs are stored in memory with a 10-minute expiry for local development; multi-worker production deployments should back OTP state with Redis.

---

## 18. Expected Learning Outcomes Achieved

- **Distinguish the roles of the frontend, backend, and database layers:** Demonstrated both analytically (responsibility map & diagrams) and empirically across separate `frontend/`, `backend/`, and PostgreSQL layers.
- **Apply the three-tier architecture to a real requirement:** Implemented a full municipal water-tanker booking workflow spanning all ten required features.
- **Justify layer placement using security and usability arguments:** Documented and tested dual-layer validation, server-authoritative pricing, JWT RBAC, and transactional double-booking prevention.
