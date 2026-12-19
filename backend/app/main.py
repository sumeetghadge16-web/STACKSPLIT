"""STACKSPLIT FastAPI application entry point."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.database import Base, engine
from app.models import (  # noqa: F401 - register ORM metadata
    Booking,
    Notification,
    PricingRule,
    Resident,
    Tanker,
    User,
    Ward,
)
from app.routers import (
    auth,
    availability,
    bookings,
    geocode,
    health,
    pricing,
    reports,
    tankers,
    wards,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("stacksplit.api")


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Ensure schema tables exist on startup (idempotent)."""
    try:
        Base.metadata.create_all(bind=engine)
    except Exception as exc:
        logger.warning("Database table initialization skipped or deferred: %s", exc)
    yield


app = FastAPI(
    title="STACKSPLIT – Municipal Water-Tanker Booking Portal API",
    description=(
        "Case Study No. 2 – STACKSPLIT – Responsibility Map for a Water-Tanker Booking Portal. "
        "Demonstrates a Three-Tier Web Application Architecture "
        "(React Frontend -> FastAPI Backend -> PostgreSQL Database)."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# Restrict CORS to configured local frontend origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.exception_handler(Exception)
async def global_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    """Return safe, structured 500 responses without leaking stack traces."""
    logger.exception("Unhandled server exception: %s", exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected internal server error occurred. Please try again."},
    )


@app.get("/", tags=["Root"])
def root() -> dict:
    return {
        "project": "STACKSPLIT",
        "title": "Case Study No. 2 – STACKSPLIT – RESPONSIBILITY MAP FOR A WATER-TANKER BOOKING PORTAL",
        "docs": "/docs",
        "health": "/api/health",
    }


# Register modular routers
app.include_router(health.router)
app.include_router(auth.router)
app.include_router(wards.router)
app.include_router(tankers.router)
app.include_router(availability.router)
app.include_router(pricing.router)
app.include_router(bookings.router)
app.include_router(reports.router)
app.include_router(geocode.router)
