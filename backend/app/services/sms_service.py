"""Pluggable SMS notification service (Feature 5 – MOCK mode for development)."""

import logging
import uuid
from abc import ABC, abstractmethod
from dataclasses import dataclass
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.booking import Booking
from app.models.notification import Notification

logger = logging.getLogger("stacksplit.sms")


@dataclass
class SmsDispatchResult:
    mode: str
    status: str
    provider_reference: str


class BaseSmsProvider(ABC):
    """Abstract SMS provider contract so real gateways (e.g., Twilio/MSG91) can be plugged in."""

    @abstractmethod
    def send(self, recipient_mobile: str, message: str) -> SmsDispatchResult:
        raise NotImplementedError


class MockSmsProvider(BaseSmsProvider):
    """Development/academic mock SMS provider that simulates SMS dispatch without external billing."""

    def send(self, recipient_mobile: str, message: str) -> SmsDispatchResult:
        ref = f"MOCK-SMS-{uuid.uuid4().hex[:10].upper()}"
        logger.info(
            "[MOCK SMS – SIMULATED] To: +91-%s | Ref: %s | Message: %s",
            recipient_mobile,
            ref,
            message,
        )
        return SmsDispatchResult(
            mode="MOCK",
            status="SIMULATED_SENT",
            provider_reference=ref,
        )


def get_sms_provider() -> BaseSmsProvider:
    """Factory returning the configured SMS provider (defaults safely to MockSmsProvider)."""
    mode = (settings.SMS_PROVIDER_MODE or "MOCK").upper()
    if mode == "MOCK":
        return MockSmsProvider()
    # Future production gateways can be wired here via environment credentials.
    return MockSmsProvider()


def send_booking_confirmation_sms(
    db: Session,
    booking: Booking,
    recipient_mobile: str,
    ward_name: str,
    tanker_code: str,
) -> Notification:
    """Compose, dispatch (simulated in MOCK mode), and persist the SMS notification record."""
    message = (
        f"[SIMULATED SMS] STACKSPLIT Municipal Water Tanker Booking Confirmed! "
        f"Ref: {booking.booking_reference}, Ward: {ward_name}, "
        f"Date: {booking.delivery_date.isoformat()} ({booking.time_slot}), "
        f"Tanker: {tanker_code} ({booking.capacity_litres}L), "
        f"Charge: Rs {float(booking.total_charge):.2f}."
    )
    provider = get_sms_provider()
    result = provider.send(recipient_mobile=recipient_mobile, message=message)

    notification = Notification(
        booking_id=booking.id,
        recipient_mobile=recipient_mobile,
        channel="SMS",
        mode=result.mode,
        message=message,
        status=result.status,
        provider_reference=result.provider_reference,
    )
    db.add(notification)
    db.flush()
    return notification
