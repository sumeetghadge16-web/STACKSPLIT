import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Droplets,
  Menu,
  X,
  ShieldCheck,
  CalendarCheck,
  SearchCheck,
  History,
  Home,
} from 'lucide-react';
import { getAdminToken } from '../services/api';

const navLinks = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/availability', label: 'Check Availability', icon: SearchCheck },
  { to: '/book', label: 'Book Tanker', icon: CalendarCheck },
  { to: '/history', label: 'Booking History', icon: History },
];

export default function MainLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const isAdminLoggedIn = Boolean(getAdminToken());
  const isAdminRoute = location.pathname.startsWith('/admin');

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Service Info Top Strip */}
      <div className="bg-civic-900 text-slate-100 text-xs py-1.5 border-b border-civic-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2">
          <span>Water-Tanker Dispatch &amp; Resident Booking Portal</span>
          <span className="text-blue-200 font-medium">
            Delivery Hours: Daily 06:00 AM &ndash; 08:00 PM
          </span>
        </div>
      </div>

      {/* Sticky Main Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-10 h-10 rounded-xl bg-civic-700 text-white flex items-center justify-center shadow-sm group-hover:bg-civic-600 transition-colors">
                <Droplets className="w-6 h-6" />
              </div>
              <div className="leading-tight">
                <span className="block text-lg font-extrabold tracking-tight text-civic-900">
                  STACKSPLIT
                </span>
                <span className="block text-[11px] font-medium text-slate-500">
                  Water-Tanker Booking Portal
                </span>
              </div>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
              {navLinks.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-civic-50 text-civic-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </NavLink>
              ))}

              <Link
                to={isAdminLoggedIn ? '/admin' : '/admin/login'}
                className={`ml-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold border transition-colors ${
                  isAdminRoute
                    ? 'bg-civic-700 text-white border-civic-700'
                    : 'bg-white text-civic-800 border-slate-300 hover:border-civic-600 hover:bg-civic-50'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                {isAdminLoggedIn ? 'Admin Console' : 'Admin Login'}
              </Link>
            </nav>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Toggle navigation menu"
            >
              {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {menuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {navLinks.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isActive
                      ? 'bg-civic-50 text-civic-700'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
            <Link
              to={isAdminLoggedIn ? '/admin' : '/admin/login'}
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold text-civic-700 bg-civic-50"
            >
              <ShieldCheck className="w-4 h-4" />
              {isAdminLoggedIn ? 'Admin Console' : 'Admin Login'}
            </Link>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-sm text-slate-600">
          <div>
            <p className="font-semibold text-slate-800">
              STACKSPLIT &ndash; Water-Tanker Booking Portal
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Online ward-wise tanker scheduling, transparent delivery tariffs, and booking tracking.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            <Link to="/availability" className="hover:text-civic-700">
              Check Availability
            </Link>
            <Link to="/book" className="hover:text-civic-700">
              Book Tanker
            </Link>
            <Link to="/history" className="hover:text-civic-700">
              Booking History
            </Link>
            <Link to={isAdminLoggedIn ? '/admin' : '/admin/login'} className="hover:text-civic-700">
              {isAdminLoggedIn ? 'Admin Console' : 'Admin Login'}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
