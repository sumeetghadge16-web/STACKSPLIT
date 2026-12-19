/**
 * Centralized REST API client communicating with the FastAPI backend tier.
 */

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

const ADMIN_TOKEN_KEY = 'stacksplit_admin_token';
const ADMIN_USER_KEY = 'stacksplit_admin_user';
const RESIDENT_TOKEN_KEY = 'stacksplit_resident_token';
const RESIDENT_MOBILE_KEY = 'stacksplit_resident_mobile';

export function getAdminToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function getAdminUser() {
  try {
    const raw = localStorage.getItem(ADMIN_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAdminSession(token, user) {
  localStorage.setItem(ADMIN_TOKEN_KEY, token);
  localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(user));
}

export function clearAdminSession() {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
  localStorage.removeItem(ADMIN_USER_KEY);
}

export function getResidentSession() {
  return {
    token: sessionStorage.getItem(RESIDENT_TOKEN_KEY),
    mobile: sessionStorage.getItem(RESIDENT_MOBILE_KEY),
  };
}

export function setResidentSession(token, mobile) {
  sessionStorage.setItem(RESIDENT_TOKEN_KEY, token);
  sessionStorage.setItem(RESIDENT_MOBILE_KEY, mobile);
}

export function clearResidentSession() {
  sessionStorage.removeItem(RESIDENT_TOKEN_KEY);
  sessionStorage.removeItem(RESIDENT_MOBILE_KEY);
}

async function request(path, options = {}) {
  const { method = 'GET', body, token, headers = {} } = options;
  const reqHeaders = {
    'Content-Type': 'application/json',
    ...headers,
  };
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      'Unable to reach the STACKSPLIT backend server. Ensure FastAPI is running on http://127.0.0.1:8000.'
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    if (typeof data === 'object' && data !== null) {
      if (typeof data.detail === 'string') {
        message = data.detail;
      } else if (Array.isArray(data.detail) && data.detail.length > 0) {
        message = data.detail.map((err) => err.msg || JSON.stringify(err)).join('; ');
      }
    }
    const err = new Error(message);
    err.status = response.status;
    err.payload = data;
    throw err;
  }

  return data;
}

export const api = {
  baseUrl: API_BASE,

  health: () => request('/api/health'),

  // Public Wards, Tankers, Pricing, Map
  getWards: () => request('/api/wards'),
  getTankers: (wardId) => request(`/api/tankers${wardId ? `?ward_id=${wardId}` : ''}`),
  getPricingRules: () => request('/api/pricing-rules'),
  calculateCharge: (payload) =>
    request('/api/calculate-charge', { method: 'POST', body: payload }),

  checkAvailability: ({ ward_id, date, time_slot, capacity }) => {
    const params = new URLSearchParams({
      ward_id: String(ward_id),
      date,
      time_slot,
    });
    if (capacity) params.set('capacity', String(capacity));
    return request(`/api/availability?${params.toString()}`);
  },

  geocodeAddress: (q, wardId) => {
    const params = new URLSearchParams({ q });
    if (wardId) params.set('ward_id', String(wardId));
    return request(`/api/geocode?${params.toString()}`);
  },

  // Bookings & Resident Verification
  createBooking: (payload) => request('/api/bookings', { method: 'POST', body: payload }),

  getBookingById: (bookingId, token) => request(`/api/bookings/${bookingId}`, { token }),

  requestResidentOtp: (mobile_number) =>
    request('/api/auth/resident-otp/request', {
      method: 'POST',
      body: { mobile_number },
    }),

  verifyResident: (payload) =>
    request('/api/auth/resident-verify', {
      method: 'POST',
      body: payload,
    }),

  getBookingHistory: (token, filters = {}) => {
    const params = new URLSearchParams();
    if (filters.ward_id) params.set('ward_id', String(filters.ward_id));
    if (filters.status) params.set('status', filters.status);
    if (filters.date) params.set('date', filters.date);
    const qs = params.toString();
    return request(`/api/bookings/history${qs ? `?${qs}` : ''}`, { token });
  },

  // Admin Auth & Protected Endpoints
  adminLogin: (credentials) =>
    request('/api/auth/login', { method: 'POST', body: credentials }),

  getAdminDashboard: (token) => request('/api/admin/dashboard', { token }),

  getDailyReport: (token, date) =>
    request(`/api/admin/reports/daily${date ? `?date=${date}` : ''}`, { token }),

  downloadDailyReportCsv: async (token, date) => {
    const res = await fetch(
      `${API_BASE}/api/admin/reports/daily?date=${encodeURIComponent(date)}&format=csv`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) {
      throw new Error('Failed to export daily CSV report.');
    }
    return res.text();
  },

  updateBookingStatus: (token, bookingId, status) =>
    request(`/api/admin/bookings/${bookingId}/status`, {
      method: 'PATCH',
      token,
      body: { status },
    }),

  // Admin Tanker Management
  adminGetTankers: (token) => request('/api/admin/tankers', { token }),
  adminCreateTanker: (token, payload) =>
    request('/api/admin/tankers', { method: 'POST', token, body: payload }),
  adminUpdateTanker: (token, tankerId, payload) =>
    request(`/api/admin/tankers/${tankerId}`, { method: 'PUT', token, body: payload }),

  // Admin Ward Management
  adminGetWards: (token) => request('/api/admin/wards', { token }),
  adminCreateWard: (token, payload) =>
    request('/api/admin/wards', { method: 'POST', token, body: payload }),
  adminUpdateWard: (token, wardId, payload) =>
    request(`/api/admin/wards/${wardId}`, { method: 'PUT', token, body: payload }),
};
