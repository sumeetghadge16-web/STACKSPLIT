import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Truck, MapPin, LogOut, ShieldCheck } from 'lucide-react';
import { useAdminAuth } from '../hooks/useAuth';

export default function AdminNav() {
  const navigate = useNavigate();
  const { user, logout } = useAdminAuth();

  function handleLogout() {
    logout();
    navigate('/admin/login');
  }

  const tabs = [
    { to: '/admin', label: 'Dashboard & Daily Report', icon: LayoutDashboard, end: true },
    { to: '/admin/tankers', label: 'Tanker Management', icon: Truck },
    { to: '/admin/wards', label: 'Ward Management', icon: MapPin },
  ];

  return (
    <div className="bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-civic-900 text-white text-xs font-bold mr-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            Admin Portal
          </span>
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-civic-50 text-civic-700 border border-civic-200'
                    : 'text-slate-600 hover:bg-slate-100'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs">
          {user && (
            <span className="text-slate-600">
              Signed in as <strong className="text-slate-900">{user.full_name}</strong> ({user.role})
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-100"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
