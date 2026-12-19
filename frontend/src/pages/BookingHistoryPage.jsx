import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  History,
  ShieldCheck,
  KeyRound,
  AlertCircle,
  LogOut,
  Filter,
  Droplets,
  ExternalLink,
} from 'lucide-react';
import {
  api,
  clearResidentSession,
  getResidentSession,
  setResidentSession,
} from '../services/api';
import { validateMobileNumber } from '../utils/validators';
import { formatCurrency, formatLitres, formatSlotLabel } from '../utils/formatters';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';

export default function BookingHistoryPage() {
  const existing = getResidentSession();
  const [token, setToken] = useState(existing.token || '');
  const [verifiedMobile, setVerifiedMobile] = useState(existing.mobile || '');

  const [mobileInput, setMobileInput] = useState(existing.mobile || '9876543210');
  const [authMode, setAuthMode] = useState('otp'); // 'otp' | 'reference'
  const [otpInput, setOtpInput] = useState('');
  const [refInput, setRefInput] = useState('');
  const [mockOtpBanner, setMockOtpBanner] = useState('');

  const [wards, setWards] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [wardFilter, setWardFilter] = useState('');

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getWards().then(setWards).catch(() => {});
  }, []);

  async function fetchHistory(activeToken, filters = {}) {
    setLoading(true);
    setError('');
    try {
      const data = await api.getBookingHistory(activeToken, filters);
      setBookings(data.bookings || []);
    } catch (err) {
      if (err.status === 401) {
        clearResidentSession();
        setToken('');
        setVerifiedMobile('');
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!token) return;
    fetchHistory(token, {
      status: statusFilter || undefined,
      ward_id: wardFilter || undefined,
    });
  }, [token, statusFilter, wardFilter]);

  async function handleRequestOtp() {
    const mobileErr = validateMobileNumber(mobileInput);
    if (mobileErr) {
      setError(mobileErr);
      return;
    }
    setError('');
    setAuthLoading(true);
    try {
      const res = await api.requestResidentOtp(mobileInput.trim());
      setMockOtpBanner(res.simulated_otp);
      setOtpInput(res.simulated_otp);
    } catch (err) {
      setError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleVerify(e) {
    e.preventDefault();
    const mobileErr = validateMobileNumber(mobileInput);
    if (mobileErr) {
      setError(mobileErr);
      return;
    }
    setError('');
    setAuthLoading(true);
    try {
      const payload =
        authMode === 'otp'
          ? { mobile_number: mobileInput.trim(), otp_code: otpInput.trim() }
          : { mobile_number: mobileInput.trim(), booking_reference: refInput.trim() };

      const res = await api.verifyResident(payload);
      setResidentSession(res.access_token, res.mobile_number);
      setToken(res.access_token);
      setVerifiedMobile(res.mobile_number);
      setMockOtpBanner('');
    } catch (err) {
      setError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleSignOut() {
    clearResidentSession();
    setToken('');
    setVerifiedMobile('');
    setBookings([]);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-civic-700 bg-civic-50 px-3 py-1 rounded-full border border-civic-100">
            <History className="w-3.5 h-3.5" />
            Resident Booking Records
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            My Water-Tanker Booking History
          </h1>
          <p className="text-slate-600 mt-1">
            Verify your registered mobile number to securely view and filter your past and upcoming
            tanker bookings.
          </p>
        </div>

        {token && (
          <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm">
            <span className="text-slate-600">
              Verified: <strong className="text-slate-900">+91 {verifiedMobile}</strong>
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
            >
              <LogOut className="w-3.5 h-3.5" />
              Switch Number
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {!token ? (
        <div className="max-w-xl bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-civic-50 text-civic-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">Verify Your Mobile Number</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                For your privacy, verify your mobile number using a simulated one-time code or an
                existing booking reference before viewing records.
              </p>
            </div>
          </div>

          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setAuthMode('otp')}
              className={`flex-1 py-2 rounded-lg transition-colors ${
                authMode === 'otp' ? 'bg-white text-civic-800 shadow-sm' : 'text-slate-600'
              }`}
            >
              Simulated OTP (MOCK Mode)
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('reference')}
              className={`flex-1 py-2 rounded-lg transition-colors ${
                authMode === 'reference' ? 'bg-white text-civic-800 shadow-sm' : 'text-slate-600'
              }`}
            >
              Booking Reference
            </button>
          </div>

          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label
                htmlFor="hist-mobile"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Registered Mobile Number
              </label>
              <div className="flex gap-2">
                <input
                  id="hist-mobile"
                  type="tel"
                  maxLength={10}
                  value={mobileInput}
                  onChange={(e) => setMobileInput(e.target.value)}
                  placeholder="9876543210"
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-civic-600"
                />
                {authMode === 'otp' && (
                  <button
                    type="button"
                    onClick={handleRequestOtp}
                    disabled={authLoading}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold border border-slate-300 hover:bg-slate-200"
                  >
                    Generate Mock OTP
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Seeded demo resident mobile: <code className="text-slate-600">9876543210</code>{' '}
                (Ref: <code className="text-slate-600">SS-DEMO-0001</code>)
              </p>
            </div>

            {mockOtpBanner && authMode === 'otp' && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                <strong>MOCK SMS OTP (Simulated):</strong> Your 6-digit verification code is{' '}
                <span className="font-mono font-bold text-sm">{mockOtpBanner}</span>.
              </div>
            )}

            {authMode === 'otp' ? (
              <div>
                <label
                  htmlFor="hist-otp"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  6-Digit Simulated OTP
                </label>
                <input
                  id="hist-otp"
                  type="text"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="Click 'Generate Mock OTP' first"
                  required
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-civic-600"
                />
              </div>
            ) : (
              <div>
                <label
                  htmlFor="hist-ref"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  Booking Reference
                </label>
                <input
                  id="hist-ref"
                  type="text"
                  value={refInput}
                  onChange={(e) => setRefInput(e.target.value)}
                  placeholder="e.g., SS-DEMO-0001"
                  required
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-civic-600"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-civic-700 text-white text-sm font-semibold hover:bg-civic-800 disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4" />
              {authLoading ? 'Verifying...' : 'Verify & View Booking History'}
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Filters */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-slate-500">
              <Filter className="w-3.5 h-3.5" />
              Filter Records:
            </span>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">All Statuses</option>
              <option value="confirmed">Confirmed</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <select
              aria-label="Filter by ward"
              value={wardFilter}
              onChange={(e) => setWardFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">All Wards</option>
              {wards.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            <span className="ml-auto text-xs font-semibold text-slate-500">
              Showing {bookings.length} record{bookings.length === 1 ? '' : 's'}
            </span>
          </div>

          {loading ? (
            <LoadingSpinner label="Loading your booking history..." />
          ) : bookings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
              <Droplets className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="font-bold text-slate-800">No Bookings Found</h3>
              <p className="text-sm text-slate-500">
                No water-tanker bookings match your mobile number and selected filters.
              </p>
              <Link
                to="/book"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-civic-700 text-white text-sm font-semibold"
              >
                Book Your First Tanker
              </Link>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-3.5 px-4 font-semibold">Booking ID</th>
                    <th className="py-3.5 px-4 font-semibold">Delivery Date &amp; Slot</th>
                    <th className="py-3.5 px-4 font-semibold">Ward</th>
                    <th className="py-3.5 px-4 font-semibold">Tanker</th>
                    <th className="py-3.5 px-4 font-semibold">Charge</th>
                    <th className="py-3.5 px-4 font-semibold">Status</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-4">
                        <span className="font-mono font-bold text-slate-900 block">
                          {b.booking_reference}
                        </span>
                        <span className="text-xs text-slate-400">#{b.id}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-medium text-slate-900 block">{b.delivery_date}</span>
                        <span className="text-xs text-slate-500">{formatSlotLabel(b.time_slot)}</span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{b.ward_name}</td>
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-900 block">{b.tanker_code}</span>
                        <span className="text-xs text-slate-500">
                          {formatLitres(b.capacity_litres)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {formatCurrency(b.total_charge)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Link
                          to={`/confirmation/${b.id}`}
                          state={{ booking: b }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-civic-700 hover:underline"
                        >
                          View
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
