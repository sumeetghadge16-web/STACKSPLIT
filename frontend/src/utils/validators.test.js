import { describe, expect, it } from 'vitest';
import {
  getTodayIsoDate,
  validateBookingForm,
  validateDeliveryDate,
  validateMobileNumber,
} from './validators';

describe('STACKSPLIT Frontend Validators (Feature 1 & Feature 10)', () => {
  it('accepts valid 10-digit Indian mobile numbers starting with 6-9', () => {
    expect(validateMobileNumber('9876543210')).toBe('');
    expect(validateMobileNumber('6123456789')).toBe('');
    expect(validateMobileNumber('7000000001')).toBe('');
    expect(validateMobileNumber('8999999999')).toBe('');
  });

  it('rejects invalid mobile numbers with clear messages', () => {
    expect(validateMobileNumber('')).not.toBe('');
    expect(validateMobileNumber('5876543210')).not.toBe('');
    expect(validateMobileNumber('987654321')).not.toBe('');
    expect(validateMobileNumber('98765abcde')).not.toBe('');
  });

  it('rejects past delivery dates and accepts today/future dates', () => {
    expect(validateDeliveryDate('2020-01-01')).not.toBe('');
    expect(validateDeliveryDate(getTodayIsoDate())).toBe('');
    expect(validateDeliveryDate('2099-12-31')).toBe('');
  });

  it('validates complete booking form fields', () => {
    const emptyErrors = validateBookingForm({});
    expect(Object.keys(emptyErrors).length).toBeGreaterThanOrEqual(5);

    const validErrors = validateBookingForm({
      resident_name: 'Priya Kulkarni',
      mobile_number: '9876543210',
      ward_id: '1',
      delivery_date: getTodayIsoDate(),
      time_slot: 'MORNING',
      capacity_litres: 10000,
      delivery_address: 'Plot 24, Sector 10, Kharghar, Navi Mumbai',
    });
    expect(validErrors).toEqual({});
  });
});
