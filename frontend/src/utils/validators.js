/**
 * Client-side validation utilities for STACKSPLIT (Feature 1 & Feature 10).
 * Note: Client-side validation provides immediate user feedback and prevents
 * unnecessary network round trips, while the FastAPI backend independently
 * enforces all validation rules for security and data integrity.
 */

export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

export function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function validateMobileNumber(value) {
  const cleaned = (value || '').trim();
  if (!cleaned) {
    return 'Mobile number is required.';
  }
  if (!/^\d+$/.test(cleaned)) {
    return 'Mobile number must contain digits only.';
  }
  if (cleaned.length !== 10) {
    return 'Mobile number must be exactly 10 digits.';
  }
  if (!INDIAN_MOBILE_REGEX.test(cleaned)) {
    return 'Enter a valid Indian mobile number starting with 6, 7, 8, or 9.';
  }
  return '';
}

export function validateDeliveryDate(value) {
  if (!value) {
    return 'Delivery date is required.';
  }
  const today = getTodayIsoDate();
  if (value < today) {
    return 'Delivery date cannot be in the past.';
  }
  return '';
}

export function validateBookingForm(form) {
  const errors = {};

  if (!form.resident_name || form.resident_name.trim().length < 2) {
    errors.resident_name = 'Enter resident full name (at least 2 characters).';
  }

  const mobileError = validateMobileNumber(form.mobile_number);
  if (mobileError) {
    errors.mobile_number = mobileError;
  }

  if (!form.ward_id) {
    errors.ward_id = 'Please select your municipal ward.';
  }

  const dateError = validateDeliveryDate(form.delivery_date);
  if (dateError) {
    errors.delivery_date = dateError;
  }

  if (!form.time_slot) {
    errors.time_slot = 'Please select a preferred delivery slot.';
  }

  if (!form.capacity_litres) {
    errors.capacity_litres = 'Please select tanker capacity.';
  }

  if (!form.delivery_address || form.delivery_address.trim().length < 8) {
    errors.delivery_address = 'Enter a complete delivery address (at least 8 characters).';
  }

  return errors;
}
