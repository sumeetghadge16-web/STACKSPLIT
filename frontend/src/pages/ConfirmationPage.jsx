import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  MessageSquare,
  Truck,
  Calendar,
  MapPin,
  Receipt,
  History,
  PlusCircle,
  AlertCircle,
} from 'lucide-react';
import { api, getAdminToken, getResidentSession } from '../services/api';
import { formatCurrency, formatLitres, formatSlotLabel } from '../utils/formatters';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import DeliveryMap from '../components/DeliveryMap';

export default function ConfirmationPage() {
  const { bookingId } = useParams();
  const location = useLocation();
  const [booking, setBooking] = useState(location.state?.booking || null);
  const [loading, setLoading] = useState(!location.state?.booking);
  const [error, setError] = useState('');

  useEffect(() => {
    if (booking) return;
    const token = getResidentSession().token || getAdminToken();
    if (!token) {
      setError('Please verify your mobile number on the Booking History page to view this confirmation.');
      setLoading(false);
      return;
    }

    api
      .getBookingById(bookingId, token)
      .then((data) => setBooking(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [booking, bookingId]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <LoadingSpinner label="Loading confirmed booking receipt..." />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 space-y-4">
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-6 flex items-start gap-3 text-rose-800">
          <AlertCircle className="w-6 h-6 shrink-0 mt-0.5" />
          <div>
            <h1 className="font-bold text-lg">Booking Confirmation Unavailable</h1>
            <p className="text-sm mt-1">{error || 'Booking record could not be loaded.'}</p>
          </div>
        </div>
        <Link
          to="/history"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-civic-700 text-white text-sm font-semibold"
        >
          Go to Booking History
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Feature 8: Booking Successful Banner (Shown ONLY after confirmed DB commit) */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Booking Successful
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
              Water Tanker Reserved!
            </h1>
            <p className="text-sm text-emerald-900 mt-1">
              Booking Reference:{' '}
              <span className="font-mono font-bold text-base">{booking.booking_reference}</span>{' '}
              (ID #{booking.id})
            </p>
          </div>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      {/* Main Receipt Details */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 sm:p-8 grid md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-civic-700" />
              Resident &amp; Schedule
            </h2>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Resident Name</dt>
                <dd className="font-semibold text-slate-900 text-right">{booking.resident_name}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Mobile Number</dt>
                <dd className="font-semibold text-slate-900 text-right">+91 {booking.mobile_number}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Ward</dt>
                <dd className="font-semibold text-slate-900 text-right">{booking.ward_name}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Delivery Date</dt>
                <dd className="font-semibold text-slate-900 text-right">{booking.delivery_date}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Time Slot</dt>
                <dd className="font-semibold text-slate-900 text-right">
                  {formatSlotLabel(booking.time_slot)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-civic-700" />
              Assigned Tanker &amp; Charges
            </h2>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Tanker Code</dt>
                <dd className="font-semibold text-slate-900 text-right">
                  {booking.tanker_code} ({booking.tanker_registration})
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Capacity</dt>
                <dd className="font-semibold text-slate-900 text-right">
                  {formatLitres(booking.capacity_litres)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Driver</dt>
                <dd className="font-semibold text-slate-900 text-right">{booking.driver_name}</dd>
              </div>
              <div className="flex justify-between gap-4 pt-2 border-t border-slate-100">
                <dt className="text-slate-500">Base + Distance + Surcharge</dt>
                <dd className="text-slate-700 text-right">
                  {formatCurrency(booking.base_charge)} + {formatCurrency(booking.distance_charge)} +{' '}
                  {formatCurrency(booking.slot_surcharge)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 items-center">
                <dt className="font-bold text-slate-900 inline-flex items-center gap-1">
                  <Receipt className="w-4 h-4 text-civic-700" />
                  Total Delivery Charge
                </dt>
                <dd className="text-lg font-extrabold text-civic-800">
                  {formatCurrency(booking.total_charge)}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Delivery Address & Map Pin */}
        <div className="border-t border-slate-200 p-6 sm:p-8 bg-slate-50/50 space-y-4">
          <div className="flex items-start gap-2 text-sm">
            <MapPin className="w-4 h-4 text-civic-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-900">Delivery Address: </span>
              <span className="text-slate-700">{booking.delivery_address}</span>
              {booking.special_instructions && (
                <p className="text-xs text-slate-500 mt-1">
                  Note: {booking.special_instructions}
                </p>
              )}
            </div>
          </div>

          {typeof booking.latitude === 'number' && typeof booking.longitude === 'number' && (
            <DeliveryMap
              latitude={booking.latitude}
              longitude={booking.longitude}
              addressLabel={booking.delivery_address}
              interactive={false}
              heightClass="h-48"
            />
          )}
        </div>
      </div>

      {/* Feature 5: Simulated SMS Notification Card */}
      {booking.sms_notification && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-teal-700" />
              <h2 className="font-bold text-slate-900">SMS Confirmation Status</h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                MODE: {booking.sms_notification.mode} (SIMULATED)
              </span>
              <StatusBadge status={booking.sms_notification.status} />
            </div>
          </div>

          <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3.5 font-mono text-xs leading-relaxed">
            {booking.sms_notification.message}
          </p>

          <p className="text-xs text-slate-500">
            Reference: <span className="font-mono">{booking.sms_notification.provider_reference}</span>{' '}
            &bull; Sent in development MOCK mode (simulated SMS; no real telecom SMS billed).
            Delivery log is stored with your booking record.
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap gap-3">
        <Link
          to="/history"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-civic-700 text-white text-sm font-semibold hover:bg-civic-800 transition-colors"
        >
          <History className="w-4 h-4" />
          View My Booking History
        </Link>
        <Link
          to="/book"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-slate-800 text-sm font-semibold border border-slate-300 hover:bg-slate-50 transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          Book Another Tanker
        </Link>
      </div>
    </div>
  );
}
