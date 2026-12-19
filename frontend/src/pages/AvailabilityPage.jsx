import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  SearchCheck,
  Truck,
  Calendar,
  MapPin,
  AlertCircle,
  ArrowRight,
  Droplets,
} from 'lucide-react';
import { api } from '../services/api';
import { getTodayIsoDate } from '../utils/validators';
import {
  CAPACITIES,
  TIME_SLOTS,
  formatCurrency,
  formatLitres,
  formatSlotLabel,
} from '../utils/formatters';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';

export default function AvailabilityPage() {
  const navigate = useNavigate();
  const [wards, setWards] = useState([]);
  const [filters, setFilters] = useState({
    ward_id: '',
    date: getTodayIsoDate(),
    time_slot: 'MORNING',
    capacity: '',
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [wardsLoading, setWardsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getWards()
      .then((data) => {
        setWards(data);
        if (data.length > 0) {
          setFilters((prev) => ({ ...prev, ward_id: String(data[0].id) }));
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setWardsLoading(false));
  }, []);

  async function handleSearch(e) {
    if (e) e.preventDefault();
    if (!filters.ward_id) {
      setError('Please select a municipal ward.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await api.checkAvailability({
        ward_id: Number(filters.ward_id),
        date: filters.date,
        time_slot: filters.time_slot,
        capacity: filters.capacity ? Number(filters.capacity) : undefined,
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (filters.ward_id && !result && !wardsLoading) {
      handleSearch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.ward_id, wardsLoading]);

  function handleBookTanker(tanker) {
    const params = new URLSearchParams({
      ward_id: String(tanker.ward_id),
      tanker_id: String(tanker.id),
      date: filters.date,
      time_slot: filters.time_slot,
      capacity: String(tanker.capacity_litres),
    });
    navigate(`/book?${params.toString()}`);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-civic-700 bg-civic-50 px-3 py-1 rounded-full border border-civic-100">
          <SearchCheck className="w-3.5 h-3.5" />
          Real-Time Ward Tanker Availability
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
          Check Water-Tanker Availability
        </h1>
        <p className="text-slate-600 mt-1">
          Select your ward, preferred date, and delivery slot to view available water tankers.
        </p>
      </div>

      {/* Filter Form */}
      <form
        onSubmit={handleSearch}
        className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm grid sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
      >
        <div>
          <label htmlFor="avail-ward" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Municipal Ward
          </label>
          <select
            id="avail-ward"
            value={filters.ward_id}
            onChange={(e) => setFilters((p) => ({ ...p, ward_id: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-civic-600"
          >
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="avail-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Delivery Date
          </label>
          <input
            id="avail-date"
            type="date"
            min={getTodayIsoDate()}
            value={filters.date}
            onChange={(e) => setFilters((p) => ({ ...p, date: e.target.value }))}
            required
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-civic-600"
          />
        </div>

        <div>
          <label htmlFor="avail-slot" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Preferred Time Slot
          </label>
          <select
            id="avail-slot"
            value={filters.time_slot}
            onChange={(e) => setFilters((p) => ({ ...p, time_slot: e.target.value }))}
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
            htmlFor="avail-capacity"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Tanker Capacity (Optional)
          </label>
          <select
            id="avail-capacity"
            value={filters.capacity}
            onChange={(e) => setFilters((p) => ({ ...p, capacity: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-civic-600"
          >
            <option value="">All Capacities</option>
            {CAPACITIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.value.toLocaleString('en-IN')} Litres
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-civic-700 text-white text-sm font-semibold hover:bg-civic-800 disabled:opacity-60 transition-colors"
        >
          <SearchCheck className="w-4 h-4" />
          {loading ? 'Checking...' : 'Check Slots'}
        </button>
      </form>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading && <LoadingSpinner label="Checking tanker availability for your ward..." />}

      {!loading && result && (
        <div className="space-y-5">
          {/* Summary Banner */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5 text-sm">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                <MapPin className="w-4 h-4 text-civic-700" />
                {result.ward_name}
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <Calendar className="w-4 h-4 text-civic-700" />
                {result.delivery_date} &bull; {formatSlotLabel(result.time_slot)}
              </span>
            </div>
            <div className="text-sm font-semibold">
              <span className="text-teal-700">{result.available_count} available</span>
              <span className="text-slate-400 mx-1.5">/</span>
              <span className="text-slate-600">{result.total_ward_tankers} assigned tankers</span>
            </div>
          </div>

          {result.tankers.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
              <Truck className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="font-bold text-slate-800">No Matching Tankers Found</h3>
              <p className="text-sm text-slate-500">
                No tankers match the selected ward and capacity filter. Try selecting &ldquo;All
                Capacities&rdquo; or another ward.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {result.tankers.map((tanker) => {
                const isFree = tanker.availability_status === 'AVAILABLE';
                return (
                  <div
                    key={tanker.id}
                    className={`bg-white rounded-2xl border p-6 shadow-sm flex flex-col justify-between gap-4 ${
                      isFree ? 'border-slate-200' : 'border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold text-civic-700 uppercase tracking-wider">
                            {tanker.tanker_code}
                          </span>
                          <h3 className="text-lg font-bold text-slate-900">
                            {tanker.registration_number}
                          </h3>
                        </div>
                        <StatusBadge status={tanker.availability_status} />
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-sm pt-1">
                        <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                          <span className="text-xs text-slate-500 block">Capacity</span>
                          <span className="font-bold text-slate-900 inline-flex items-center gap-1 mt-0.5">
                            <Droplets className="w-3.5 h-3.5 text-civic-600" />
                            {formatLitres(tanker.capacity_litres)}
                          </span>
                        </div>
                        <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                          <span className="text-xs text-slate-500 block">Delivery Charge</span>
                          <span className="font-bold text-slate-900 block mt-0.5">
                            {formatCurrency(tanker.estimated_total_charge)}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-500">
                        Driver: <span className="font-medium text-slate-700">{tanker.driver_name}</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!isFree}
                      onClick={() => handleBookTanker(tanker)}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                        isFree
                          ? 'bg-civic-700 text-white hover:bg-civic-800'
                          : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {isFree ? (
                        <>
                          Book This Tanker
                          <ArrowRight className="w-4 h-4" />
                        </>
                      ) : tanker.availability_status === 'BOOKED' ? (
                        'Already Booked for Slot'
                      ) : (
                        `Unavailable (${tanker.status})`
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
