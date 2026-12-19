import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Droplets,
  ArrowRight,
  SearchCheck,
  MapPin,
  ShieldCheck,
  Calculator,
  Clock,
  CheckCircle2,
  Truck,
  HelpCircle,
  CalendarDays,
  PhoneCall,
} from 'lucide-react';
import { api } from '../services/api';
import { formatCurrency } from '../utils/formatters';

export default function HomePage() {
  const [wards, setWards] = useState([]);
  const [tankers, setTankers] = useState([]);
  const [rules, setRules] = useState([]);
  const [health, setHealth] = useState(null);
  const [statusLoading, setStatusLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      api.getWards(),
      api.getTankers(),
      api.getPricingRules(),
      api.health(),
    ])
      .then(([wRes, tRes, rRes, hRes]) => {
        if (wRes.status === 'fulfilled') setWards(wRes.value);
        if (tRes.status === 'fulfilled') setTankers(tRes.value);
        if (rRes.status === 'fulfilled') setRules(rRes.value);
        if (hRes.status === 'fulfilled') setHealth(hRes.value);
      })
      .finally(() => setStatusLoading(false));
  }, []);

  const availableFleet = tankers.filter((t) => t.status === 'available').length;
  const isOnline = health?.status === 'ok';

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-civic-50 border border-civic-100 text-civic-700 text-xs font-semibold">
              <Droplets className="w-3.5 h-3.5" />
              Municipal Water Supply &bull; Ward-Wise Tanker Booking Service
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
              Book a Water Tanker for Your Ward Quickly &amp; Reliably
            </h1>

            <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
              Designed for residents in areas without piped water supply. Check live tanker
              availability by ward and date, view transparent distance-based delivery charges,
              mark your delivery location on the map, and receive instant booking confirmation.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/book"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-civic-700 text-white font-semibold shadow-sm hover:bg-civic-800 transition-colors"
              >
                Book a Water Tanker
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/availability"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-slate-800 font-semibold border border-slate-300 hover:bg-slate-50 transition-colors"
              >
                <SearchCheck className="w-4 h-4 text-civic-700" />
                Check Availability
              </Link>
            </div>
          </div>

          {/* Live Service Overview Card */}
          <div className="lg:col-span-5">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                    Live Service Overview
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Real-time ward coverage and active tanker fleet
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                    isOnline
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : statusLoading
                        ? 'bg-slate-100 text-slate-600 border border-slate-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isOnline ? 'bg-emerald-500' : statusLoading ? 'bg-slate-400' : 'bg-rose-500'
                    }`}
                  />
                  {isOnline ? 'Portal Online' : statusLoading ? 'Connecting...' : 'Service Offline'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white rounded-xl p-4 border border-slate-200">
                  <p className="text-xs font-medium text-slate-500">Served Wards</p>
                  <p className="text-2xl font-extrabold text-civic-800 mt-1">
                    {wards.length || '—'}
                  </p>
                </div>
                <div className="bg-white rounded-xl p-4 border border-slate-200">
                  <p className="text-xs font-medium text-slate-500">Active Tankers</p>
                  <p className="text-2xl font-extrabold text-teal-700 mt-1">
                    {tankers.length ? `${availableFleet} / ${tankers.length}` : '—'}
                  </p>
                </div>
              </div>

              {rules.length > 0 && (
                <div className="bg-white rounded-xl p-4 border border-slate-200 space-y-2">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Standard Tanker Delivery Tariffs
                  </p>
                  <div className="divide-y divide-slate-100 text-sm">
                    {rules.map((rule) => (
                      <div key={rule.capacity_litres} className="py-1.5 flex justify-between">
                        <span className="text-slate-600 font-medium">
                          {rule.capacity_litres.toLocaleString('en-IN')} Litres
                        </span>
                        <span className="font-semibold text-slate-900">
                          {formatCurrency(rule.base_charge)} + {formatCurrency(rule.per_km_rate)}/km
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Link
                to="/availability"
                className="flex items-center justify-between px-4 py-3 rounded-xl bg-civic-50 border border-civic-100 text-civic-800 text-xs font-semibold hover:bg-civic-100 transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <CalendarDays className="w-4 h-4" />
                  Check Tanker Availability by Ward &amp; Date
                </span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How Residents Can Book */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold text-slate-900">How to Book a Water Tanker</h2>
          <p className="text-slate-600 mt-1.5">
            Schedule a delivery to your doorstep in four straightforward steps.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-8">
          {[
            {
              step: 'Step 1',
              title: 'Check Ward & Date',
              desc: 'Select your municipal ward, preferred delivery date, and time slot to view open tankers.',
              icon: SearchCheck,
            },
            {
              step: 'Step 2',
              title: 'Pin Your Address',
              desc: 'Enter your full delivery address and adjust the map pin so the driver finds your gate easily.',
              icon: MapPin,
            },
            {
              step: 'Step 3',
              title: 'Review Charges & Book',
              desc: 'Verify the itemized delivery charge and reserve your tanker slot with instant conflict protection.',
              icon: ShieldCheck,
            },
            {
              step: 'Step 4',
              title: 'Confirmation & History',
              desc: 'Get your booking reference and confirmation notice, and review past bookings anytime.',
              icon: CheckCircle2,
            },
          ].map(({ step, title, desc, icon: Icon }) => (
            <div
              key={step}
              className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-civic-50 text-civic-700 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-slate-400 uppercase">{step}</span>
              </div>
              <h3 className="font-bold text-slate-900">{title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Service Highlights & Resident Help */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">Service Information</h2>
          <div className="grid sm:grid-cols-3 gap-6 mt-6">
            <div className="space-y-2">
              <Calculator className="w-6 h-6 text-civic-700" />
              <h3 className="font-semibold text-slate-900">Transparent Pricing</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Charges are calculated automatically from tanker capacity, ward distance from the
                filling depot, and delivery time slot—no hidden fees.
              </p>
            </div>
            <div className="space-y-2">
              <Truck className="w-6 h-6 text-teal-700" />
              <h3 className="font-semibold text-slate-900">Guaranteed Slot Allocation</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Each tanker is reserved exclusively for one booking per time slot, preventing
                overlapping dispatches and delivery delays.
              </p>
            </div>
            <div className="space-y-2">
              <Clock className="w-6 h-6 text-civic-700" />
              <h3 className="font-semibold text-slate-900">Three Daily Delivery Windows</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Choose Morning (06:00–10:00 AM), Afternoon (11:00 AM–03:00 PM), or Evening
                (04:00–08:00 PM) deliveries across all active wards.
              </p>
            </div>
          </div>
        </div>

        {/* Resident Help & Quick Access */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-8 shadow-sm flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 text-civic-700 font-bold text-sm">
              <HelpCircle className="w-5 h-5" />
              Resident Support &amp; Help
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Need to check an existing reservation or verify your delivery slot? Use your
              registered 10-digit mobile number on the Booking History page.
            </p>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs text-slate-600">
              <p className="flex items-center gap-2 font-semibold text-slate-800">
                <PhoneCall className="w-3.5 h-3.5 text-civic-700" />
                Dispatch Support Desk
              </p>
              <p>Service Hours: Monday &ndash; Sunday, 06:00 AM &ndash; 08:00 PM</p>
              <p>Keep your Booking Reference (e.g., SS-YYYYMMDD-XXXXXX) ready when enquiring.</p>
            </div>
          </div>

          <Link
            to="/history"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold border border-slate-200 hover:bg-slate-200 transition-colors"
          >
            View My Booking History
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
