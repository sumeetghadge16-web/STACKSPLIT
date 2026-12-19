import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileSpreadsheet,
  Calendar,
  Truck,
  ClipboardList,
  IndianRupee,
  AlertCircle,
  Download,
  RefreshCw,
} from 'lucide-react';
import { api, clearAdminSession, getAdminToken } from '../services/api';
import { getTodayIsoDate } from '../utils/validators';
import { formatCurrency, formatLitres, formatSlotLabel } from '../utils/formatters';
import AdminNav from '../components/AdminNav';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const token = getAdminToken();

  const [summary, setSummary] = useState(null);
  const [reportDate, setReportDate] = useState(getTodayIsoDate());
  const [dailyReport, setDailyReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    if (!token) {
      navigate('/admin/login');
      return;
    }
    loadAll(reportDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function loadAll(targetDate) {
    setLoading(true);
    setError('');
    try {
      const [sumData, repData] = await Promise.all([
        api.getAdminDashboard(token),
        api.getDailyReport(token, targetDate),
      ]);
      setSummary(sumData);
      setDailyReport(repData);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearAdminSession();
        navigate('/admin/login');
        return;
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDateChange(newDate) {
    setReportDate(newDate);
    setReportLoading(true);
    setError('');
    try {
      const repData = await api.getDailyReport(token, newDate);
      setDailyReport(repData);
    } catch (err) {
      setError(err.message);
    } finally {
      setReportLoading(false);
    }
  }

  async function handleExportCsv() {
    try {
      const csvText = await api.downloadDailyReportCsv(token, reportDate);
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `stacksplit-daily-report-${reportDate}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleStatusChange(bookingId, nextStatus) {
    setUpdatingId(bookingId);
    try {
      await api.updateBookingStatus(token, bookingId, nextStatus);
      await loadAll(reportDate);
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingId(null);
    }
  }

  if (!token) return null;

  return (
    <div>
      <AdminNav />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Municipal Operations Dashboard
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Live booking metrics, fleet readiness, and daily booking reports.
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadAll(reportDate)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh Data
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {loading || !summary ? (
          <LoadingSpinner label="Loading municipal dashboard statistics..." />
        ) : (
          <>
            {/* KPI Cards */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>Total Bookings</span>
                  <ClipboardList className="w-4 h-4 text-civic-700" />
                </div>
                <p className="text-3xl font-extrabold text-slate-900 mt-2">
                  {summary.total_bookings}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Today: <strong className="text-civic-700">{summary.todays_bookings}</strong> &bull;
                  Confirmed: {summary.confirmed_bookings}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>Available Tankers</span>
                  <Truck className="w-4 h-4 text-teal-700" />
                </div>
                <p className="text-3xl font-extrabold text-teal-700 mt-2">
                  {summary.available_tankers}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Unavailable / Maintenance:{' '}
                  <strong className="text-amber-700">{summary.unavailable_tankers}</strong>
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>Active Revenue</span>
                  <IndianRupee className="w-4 h-4 text-civic-700" />
                </div>
                <p className="text-3xl font-extrabold text-slate-900 mt-2">
                  {formatCurrency(summary.total_revenue)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Excludes cancelled bookings
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                  <span>Status Breakdown</span>
                  <Calendar className="w-4 h-4 text-civic-700" />
                </div>
                <div className="mt-2.5 space-y-1 text-xs font-medium">
                  <div className="flex justify-between">
                    <span className="text-emerald-700">Confirmed</span>
                    <strong>{summary.confirmed_bookings}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-amber-700">Pending</span>
                    <strong>{summary.pending_bookings}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-rose-700">Cancelled</span>
                    <strong>{summary.cancelled_bookings}</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Feature 9: Daily Booking Report */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <FileSpreadsheet className="w-5 h-5 text-civic-700" />
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Daily Booking Report
                    </h2>
                    <p className="text-xs text-slate-500">
                      Summary of bookings, delivery statuses, ward totals, and revenue for the selected date.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="date"
                    aria-label="Daily report date"
                    value={reportDate}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-civic-600"
                  />
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-civic-700 text-white text-sm font-semibold hover:bg-civic-800"
                  >
                    <Download className="w-4 h-4" />
                    Export CSV
                  </button>
                </div>
              </div>

              {reportLoading ? (
                <LoadingSpinner label="Generating daily report..." />
              ) : dailyReport ? (
                <div className="p-6 space-y-6">
                  {/* Daily Totals Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                      <span className="text-xs text-slate-500">Total</span>
                      <p className="text-xl font-extrabold text-slate-900">
                        {dailyReport.total_bookings}
                      </p>
                    </div>
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5">
                      <span className="text-xs text-emerald-700">Confirmed</span>
                      <p className="text-xl font-extrabold text-emerald-800">
                        {dailyReport.confirmed_count}
                      </p>
                    </div>
                    <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5">
                      <span className="text-xs text-blue-700">Completed</span>
                      <p className="text-xl font-extrabold text-blue-800">
                        {dailyReport.completed_count}
                      </p>
                    </div>
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5">
                      <span className="text-xs text-amber-800">Pending</span>
                      <p className="text-xl font-extrabold text-amber-900">
                        {dailyReport.pending_count}
                      </p>
                    </div>
                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5">
                      <span className="text-xs text-rose-700">Cancelled</span>
                      <p className="text-xl font-extrabold text-rose-800">
                        {dailyReport.cancelled_count}
                      </p>
                    </div>
                    <div className="rounded-xl bg-civic-50 border border-civic-200 p-3.5">
                      <span className="text-xs text-civic-700">Day Revenue</span>
                      <p className="text-xl font-extrabold text-civic-900">
                        {formatCurrency(dailyReport.total_revenue)}
                      </p>
                    </div>
                  </div>

                  {/* Ward Breakdown */}
                  {dailyReport.ward_breakdown?.length > 0 && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Ward-Wise Summary ({reportDate})
                      </h3>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {dailyReport.ward_breakdown.map((w) => (
                          <div
                            key={w.ward_id}
                            className="bg-white rounded-lg border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-xs"
                          >
                            <span className="font-semibold text-slate-800">{w.ward_name}</span>
                            <span className="text-slate-600">
                              <strong>{w.booking_count}</strong> &bull; {formatCurrency(w.total_revenue)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Bookings Table */}
                  {dailyReport.bookings.length === 0 ? (
                    <div className="text-center py-10 text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                      No water-tanker bookings recorded for <strong>{reportDate}</strong>.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-slate-50 border-y border-slate-200 text-xs uppercase text-slate-500">
                            <th className="py-3 px-3 font-semibold">Ref</th>
                            <th className="py-3 px-3 font-semibold">Resident</th>
                            <th className="py-3 px-3 font-semibold">Ward</th>
                            <th className="py-3 px-3 font-semibold">Slot &amp; Tanker</th>
                            <th className="py-3 px-3 font-semibold">Charge</th>
                            <th className="py-3 px-3 font-semibold">Status</th>
                            <th className="py-3 px-3 font-semibold text-right">Update</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {dailyReport.bookings.map((b) => (
                            <tr key={b.id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-3 font-mono font-bold text-slate-900">
                                {b.booking_reference}
                              </td>
                              <td className="py-3 px-3">
                                <span className="font-medium text-slate-900 block">
                                  {b.resident_name}
                                </span>
                                <span className="text-xs text-slate-500">{b.mobile_number}</span>
                              </td>
                              <td className="py-3 px-3 text-slate-700">{b.ward_name}</td>
                              <td className="py-3 px-3">
                                <span className="font-medium text-slate-900 block">
                                  {b.tanker_code} ({formatLitres(b.capacity_litres)})
                                </span>
                                <span className="text-xs text-slate-500">
                                  {formatSlotLabel(b.time_slot)}
                                </span>
                              </td>
                              <td className="py-3 px-3 font-bold text-slate-900">
                                {formatCurrency(b.total_charge)}
                              </td>
                              <td className="py-3 px-3">
                                <StatusBadge status={b.status} />
                              </td>
                              <td className="py-3 px-3 text-right">
                                <select
                                  aria-label={`Change status for ${b.booking_reference}`}
                                  disabled={updatingId === b.id}
                                  value={b.status}
                                  onChange={(e) => handleStatusChange(b.id, e.target.value)}
                                  className="rounded-lg border border-slate-300 px-2 py-1 text-xs bg-white"
                                >
                                  <option value="confirmed">Confirmed</option>
                                  <option value="pending">Pending</option>
                                  <option value="completed">Completed</option>
                                  <option value="cancelled">Cancelled</option>
                                </select>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : null}
            </section>

            {/* Recent Bookings Across All Dates */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-200">
                <h2 className="text-lg font-bold text-slate-900">Recent Bookings (All Dates)</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Latest 10 water-tanker reservations across all dates.
                </p>
              </div>
              {summary.recent_bookings?.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No recent bookings found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="py-3 px-4 font-semibold">Ref</th>
                        <th className="py-3 px-4 font-semibold">Delivery Date</th>
                        <th className="py-3 px-4 font-semibold">Resident</th>
                        <th className="py-3 px-4 font-semibold">Ward &amp; Tanker</th>
                        <th className="py-3 px-4 font-semibold">Charge</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {summary.recent_bookings.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono font-bold text-slate-900">
                            {b.booking_reference}
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {b.delivery_date} ({b.time_slot})
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-medium text-slate-900 block">
                              {b.resident_name}
                            </span>
                            <span className="text-xs text-slate-500">{b.mobile_number}</span>
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {b.ward_name} &bull; <strong>{b.tanker_code}</strong>
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900">
                            {formatCurrency(b.total_charge)}
                          </td>
                          <td className="py-3 px-4">
                            <StatusBadge status={b.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
