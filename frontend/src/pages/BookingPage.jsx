import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CalendarCheck,
  MapPin,
  Calculator,
  AlertCircle,
  LocateFixed,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { api, setResidentSession } from '../services/api';
import {
  getTodayIsoDate,
  validateBookingForm,
  validateDeliveryDate,
  validateMobileNumber,
} from '../utils/validators';
import { CAPACITIES, TIME_SLOTS, formatCurrency } from '../utils/formatters';
import DeliveryMap from '../components/DeliveryMap';

export default function BookingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [wards, setWards] = useState([]);
  const [wardTankers, setWardTankers] = useState([]);
  const [chargeBreakdown, setChargeBreakdown] = useState(null);
  const [chargeLoading, setChargeLoading] = useState(false);

  const [form, setForm] = useState({
    resident_name: '',
    mobile_number: '',
    ward_id: searchParams.get('ward_id') || '',
    tanker_id: searchParams.get('tanker_id') || '',
    delivery_date: searchParams.get('date') || getTodayIsoDate(),
    time_slot: searchParams.get('time_slot') || 'MORNING',
    capacity_litres: Number(searchParams.get('capacity')) || 10000,
    delivery_address: '',
    latitude: 19.0473,
    longitude: 73.0699,
    special_instructions: '',
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [mapFallbackNotice, setMapFallbackNotice] = useState('');

  // Load active wards from FastAPI
  useEffect(() => {
    api
      .getWards()
      .then((data) => {
        setWards(data);
        setForm((prev) => {
          const selectedWard =
            data.find((w) => String(w.id) === String(prev.ward_id)) || data[0];
          if (!selectedWard) return prev;
          return {
            ...prev,
            ward_id: String(selectedWard.id),
            latitude: selectedWard.latitude,
            longitude: selectedWard.longitude,
          };
        });
      })
      .catch((err) => setSubmitError(err.message));
  }, []);

  const selectedWard = useMemo(
    () => wards.find((w) => String(w.id) === String(form.ward_id)),
    [wards, form.ward_id]
  );

  // Load available tankers for the chosen ward/date/slot
  useEffect(() => {
    if (!form.ward_id || !form.delivery_date || !form.time_slot) return;
    if (validateDeliveryDate(form.delivery_date)) return;

    api
      .checkAvailability({
        ward_id: Number(form.ward_id),
        date: form.delivery_date,
        time_slot: form.time_slot,
      })
      .then((data) => setWardTankers(data.tankers || []))
      .catch(() => setWardTankers([]));
  }, [form.ward_id, form.delivery_date, form.time_slot]);

  // Fetch authoritative delivery charge breakdown from FastAPI backend (Feature 4)
  useEffect(() => {
    if (!form.ward_id || !form.capacity_litres || !form.time_slot) return;
    setChargeLoading(true);
    api
      .calculateCharge({
        ward_id: Number(form.ward_id),
        capacity_litres: Number(form.capacity_litres),
        time_slot: form.time_slot,
      })
      .then((data) => setChargeBreakdown(data))
      .catch(() => setChargeBreakdown(null))
      .finally(() => setChargeLoading(false));
  }, [form.ward_id, form.capacity_litres, form.time_slot]);

  function handleChange(e) {
    const { name, value } = e.target;

    if (name === 'ward_id') {
      const ward = wards.find((w) => String(w.id) === String(value));
      setForm((prev) => ({
        ...prev,
        ward_id: value,
        tanker_id: '',
        latitude: ward ? ward.latitude : prev.latitude,
        longitude: ward ? ward.longitude : prev.longitude,
      }));
      setMapFallbackNotice('');
      setFieldErrors((prev) => ({ ...prev, ward_id: '' }));
      return;
    }

    if (name === 'tanker_id') {
      const chosen = wardTankers.find((t) => String(t.id) === String(value));
      setForm((prev) => ({
        ...prev,
        tanker_id: value,
        capacity_litres: chosen ? chosen.capacity_litres : prev.capacity_litres,
      }));
      return;
    }

    setForm((prev) => ({
      ...prev,
      [name]: name === 'capacity_litres' ? Number(value) : value,
      ...(name === 'delivery_date' || name === 'time_slot' ? { tanker_id: '' } : {}),
    }));

    // Real-time field feedback for mobile number and delivery date (Feature 1 & Feature 10)
    if (name === 'mobile_number') {
      setFieldErrors((prev) => ({ ...prev, mobile_number: validateMobileNumber(value) }));
    } else if (name === 'delivery_date') {
      setFieldErrors((prev) => ({ ...prev, delivery_date: validateDeliveryDate(value) }));
    } else {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  }

  async function handleLocateAddress() {
    if (!form.delivery_address || form.delivery_address.trim().length < 4) {
      setFieldErrors((prev) => ({
        ...prev,
        delivery_address: 'Enter a street or landmark first to locate on map.',
      }));
      return;
    }
    setGeocoding(true);
    setMapFallbackNotice('');
    try {
      // Only send the street/ward query (never resident name or mobile number)
      const queryText = selectedWard
        ? `${form.delivery_address}, ${selectedWard.name}, Navi Mumbai`
        : form.delivery_address;
      const geo = await api.geocodeAddress(queryText, form.ward_id || undefined);
      setForm((prev) => ({
        ...prev,
        latitude: geo.latitude,
        longitude: geo.longitude,
      }));
      if (geo.fallback_used) {
        setMapFallbackNotice(
          'Live Nominatim geocoding did not return an exact pin (or is offline). Map centered on your selected ward—click the map or drag the blue pin to mark your exact delivery gate.'
        );
      }
    } catch {
      setMapFallbackNotice(
        'Geocoding service temporarily unavailable. Map centered on your ward—drag the blue pin manually.'
      );
    } finally {
      setGeocoding(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError('');

    const errors = validateBookingForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        resident_name: form.resident_name.trim(),
        mobile_number: form.mobile_number.trim(),
        ward_id: Number(form.ward_id),
        tanker_id: form.tanker_id ? Number(form.tanker_id) : null,
        delivery_date: form.delivery_date,
        time_slot: form.time_slot,
        capacity_litres: Number(form.capacity_litres),
        delivery_address: form.delivery_address.trim(),
        latitude: form.latitude,
        longitude: form.longitude,
        special_instructions: form.special_instructions.trim() || null,
      };

      const response = await api.createBooking(payload);

      // Store scoped resident access token so confirmation & booking history load smoothly
      setResidentSession(response.resident_access_token, response.booking.mobile_number);

      navigate(`/confirmation/${response.booking.id}`, {
        state: { booking: response.booking },
      });
    } catch (err) {
      setSubmitError(err.message || 'Unable to complete booking.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-civic-700 bg-civic-50 px-3 py-1 rounded-full border border-civic-100">
          <CalendarCheck className="w-3.5 h-3.5" />
          Online Tanker Reservation
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
          Book a Municipal Water Tanker
        </h1>
        <p className="text-slate-600 mt-1">
          Complete the resident booking form below to schedule your delivery. Charges are calculated
          automatically from ward distance and tanker capacity.
        </p>
      </div>

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Booking Could Not Be Completed</p>
            <p className="mt-0.5">{submitError}</p>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Booking Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6"
        >
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-lg font-bold text-slate-900">1. Resident Contact Details</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter your name and 10-digit Indian mobile number for booking confirmation and lookup.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="resident_name"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Resident Full Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="resident_name"
                name="resident_name"
                type="text"
                placeholder="e.g., Aarav Deshmukh"
                value={form.resident_name}
                onChange={handleChange}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                  fieldErrors.resident_name
                    ? 'border-rose-400 focus:ring-rose-500'
                    : 'border-slate-300 focus:ring-civic-600'
                }`}
              />
              {fieldErrors.resident_name && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.resident_name}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="mobile_number"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Mobile Number (10 Digits) <span className="text-rose-600">*</span>
              </label>
              <input
                id="mobile_number"
                name="mobile_number"
                type="tel"
                maxLength={10}
                placeholder="e.g., 9876543210"
                value={form.mobile_number}
                onChange={handleChange}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                  fieldErrors.mobile_number
                    ? 'border-rose-400 focus:ring-rose-500'
                    : 'border-slate-300 focus:ring-civic-600'
                }`}
              />
              {fieldErrors.mobile_number ? (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.mobile_number}</p>
              ) : (
                <p className="text-xs text-slate-400 mt-1">
                  Must start with 6, 7, 8, or 9. Used for SMS confirmation &amp; history lookup.
                </p>
              )}
            </div>
          </div>

          <div className="border-b border-slate-100 pb-4 pt-2">
            <h2 className="text-lg font-bold text-slate-900">2. Ward, Schedule &amp; Tanker</h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="ward_id" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Municipal Ward <span className="text-rose-600">*</span>
              </label>
              <select
                id="ward_id"
                name="ward_id"
                value={form.ward_id}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-civic-600"
              >
                {wards.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.distance_km} km from depot)
                  </option>
                ))}
              </select>
              {fieldErrors.ward_id && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.ward_id}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="delivery_date"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Preferred Delivery Date <span className="text-rose-600">*</span>
              </label>
              <input
                id="delivery_date"
                name="delivery_date"
                type="date"
                min={getTodayIsoDate()}
                value={form.delivery_date}
                onChange={handleChange}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                  fieldErrors.delivery_date
                    ? 'border-rose-400 focus:ring-rose-500'
                    : 'border-slate-300 focus:ring-civic-600'
                }`}
              />
              {fieldErrors.delivery_date && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.delivery_date}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="time_slot"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Preferred Delivery Slot <span className="text-rose-600">*</span>
              </label>
              <select
                id="time_slot"
                name="time_slot"
                value={form.time_slot}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-civic-600"
              >
                {TIME_SLOTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="capacity_litres"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Tanker Capacity <span className="text-rose-600">*</span>
              </label>
              <select
                id="capacity_litres"
                name="capacity_litres"
                value={form.capacity_litres}
                onChange={handleChange}
                disabled={Boolean(form.tanker_id)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-civic-600"
              >
                {CAPACITIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional specific tanker selector */}
          <div>
            <label htmlFor="tanker_id" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Specific Tanker (Optional – Auto-assigned if left blank)
            </label>
            <select
              id="tanker_id"
              name="tanker_id"
              value={form.tanker_id}
              onChange={handleChange}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-civic-600"
            >
              <option value="">Auto-assign best available tanker matching capacity</option>
              {wardTankers.map((t) => (
                <option
                  key={t.id}
                  value={t.id}
                  disabled={t.availability_status !== 'AVAILABLE'}
                >
                  {t.tanker_code} ({t.registration_number}) – {t.capacity_litres.toLocaleString('en-IN')}L –{' '}
                  {t.availability_status}
                </option>
              ))}
            </select>
          </div>

          <div className="border-b border-slate-100 pb-4 pt-2">
            <h2 className="text-lg font-bold text-slate-900">
              3. Delivery Address &amp; Map Pin (OpenStreetMap)
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="delivery_address"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Full Delivery Address <span className="text-rose-600">*</span>
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="delivery_address"
                  name="delivery_address"
                  type="text"
                  placeholder="Plot / House No., Society, Road, Nearest Landmark"
                  value={form.delivery_address}
                  onChange={handleChange}
                  className={`flex-1 rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                    fieldErrors.delivery_address
                      ? 'border-rose-400 focus:ring-rose-500'
                      : 'border-slate-300 focus:ring-civic-600'
                  }`}
                />
                <button
                  type="button"
                  onClick={handleLocateAddress}
                  disabled={geocoding}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold border border-slate-300 hover:bg-slate-200 disabled:opacity-60"
                >
                  {geocoding ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <LocateFixed className="w-4 h-4 text-civic-700" />
                  )}
                  Locate on Map
                </button>
              </div>
              {fieldErrors.delivery_address && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.delivery_address}</p>
              )}
            </div>

            <DeliveryMap
              latitude={form.latitude}
              longitude={form.longitude}
              addressLabel={form.delivery_address || selectedWard?.name || 'Delivery Location'}
              fallbackNotice={mapFallbackNotice}
              interactive={true}
              heightClass="h-64"
              onLocationChange={(lat, lng) =>
                setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }))
              }
            />

            <div>
              <label
                htmlFor="special_instructions"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Additional Delivery Instructions (Optional)
              </label>
              <textarea
                id="special_instructions"
                name="special_instructions"
                rows={2}
                maxLength={300}
                placeholder="e.g., Gate width info, overhead tank hose length, call security guard..."
                value={form.special_instructions}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-civic-600"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-civic-700 text-white font-semibold shadow-sm hover:bg-civic-800 disabled:opacity-60 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Confirming Your Booking...
                </>
              ) : (
                <>
                  <CalendarCheck className="w-5 h-5" />
                  Confirm Water-Tanker Booking
                </>
              )}
            </button>
          </div>
        </form>

        {/* Right Column: Server-Authoritative Charge Breakdown */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Calculator className="w-5 h-5 text-civic-700" />
              <div>
                <h2 className="font-bold text-slate-900">Delivery Charge Estimate</h2>
                <p className="text-xs text-slate-500">Standard ward &amp; capacity tariff</p>
              </div>
            </div>

            {chargeLoading ? (
              <div className="py-6 text-center text-sm text-slate-500">
                Calculating official municipal tariff...
              </div>
            ) : chargeBreakdown ? (
              <div className="space-y-3 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Ward Distance</span>
                  <span className="font-medium text-slate-900">{chargeBreakdown.distance_km} km</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Base Tariff ({chargeBreakdown.capacity_litres.toLocaleString('en-IN')} L)</span>
                  <span className="font-medium text-slate-900">
                    {formatCurrency(chargeBreakdown.base_charge)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>
                    Distance Charge ({chargeBreakdown.distance_km} km &times; ₹{chargeBreakdown.per_km_rate})
                  </span>
                  <span className="font-medium text-slate-900">
                    {formatCurrency(chargeBreakdown.distance_charge)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Evening Slot Surcharge</span>
                  <span className="font-medium text-slate-900">
                    {formatCurrency(chargeBreakdown.slot_surcharge)}
                  </span>
                </div>
                <div className="border-t border-slate-200 pt-3 flex justify-between items-center">
                  <span className="font-bold text-slate-900">Total Payable</span>
                  <span className="text-xl font-extrabold text-civic-800">
                    {formatCurrency(chargeBreakdown.total_charge)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-2.5 leading-relaxed">
                  {chargeBreakdown.pricing_note}
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Select a ward and capacity to preview charges.</p>
            )}
          </div>

          <div className="bg-civic-50 border border-civic-100 rounded-2xl p-5 space-y-2.5 text-xs text-civic-900">
            <div className="flex items-center gap-2 font-bold">
              <ShieldCheck className="w-4 h-4 text-civic-700" />
              Booking &amp; Pricing Assurance
            </div>
            <ul className="space-y-1.5 list-disc pl-4 text-slate-700 leading-relaxed">
              <li>Final delivery charges follow standard ward-distance and capacity tariffs.</li>
              <li>Each tanker slot is exclusively reserved to prevent overlapping bookings.</li>
              <li>Your booking reference is issued immediately once reservation is confirmed.</li>
            </ul>
          </div>

          {selectedWard && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 text-xs text-slate-600 space-y-1">
              <p className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-civic-700" />
                {selectedWard.name}
              </p>
              <p>
                Zone: {selectedWard.zone} &bull; Distance from Depot: {selectedWard.distance_km} km
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
