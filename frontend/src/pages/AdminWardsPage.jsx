import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { api, clearAdminSession, getAdminToken } from '../services/api';
import AdminNav from '../components/AdminNav';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';

export default function AdminWardsPage() {
  const navigate = useNavigate();
  const token = getAdminToken();

  const [wards, setWards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [newWard, setNewWard] = useState({
    code: '',
    name: '',
    zone: 'Central Zone',
    distance_km: 6.0,
    latitude: 19.033,
    longitude: 73.0297,
    is_active: true,
  });

  useEffect(() => {
    if (!token) {
      navigate('/admin/login');
      return;
    }
    loadWards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function loadWards() {
    setLoading(true);
    setError('');
    try {
      const data = await api.adminGetWards(token);
      setWards(data);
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

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.adminCreateWard(token, {
        ...newWard,
        distance_km: Number(newWard.distance_km),
        latitude: Number(newWard.latitude),
        longitude: Number(newWard.longitude),
      });
      setSuccess(`Ward ${newWard.code.toUpperCase()} added successfully.`);
      setShowAdd(false);
      setNewWard({
        code: '',
        name: '',
        zone: 'Central Zone',
        distance_km: 6.0,
        latitude: 19.033,
        longitude: 73.0297,
        is_active: true,
      });
      loadWards();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleWard(ward) {
    setError('');
    setSuccess('');
    try {
      await api.adminUpdateWard(token, ward.id, { is_active: !ward.is_active });
      setSuccess(`Ward ${ward.code} ${ward.is_active ? 'deactivated' : 'activated'}.`);
      loadWards();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!token) return null;

  return (
    <div>
      <AdminNav />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Municipal Ward Management</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Manage municipal wards, depot distances (used in server pricing), and active status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd((p) => !p)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-civic-700 text-white text-sm font-semibold hover:bg-civic-800"
          >
            <Plus className="w-4 h-4" />
            {showAdd ? 'Cancel' : 'Add New Ward'}
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {showAdd && (
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm grid sm:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ward Code</label>
              <input
                required
                placeholder="e.g., WARD-07"
                value={newWard.code}
                onChange={(e) => setNewWard((p) => ({ ...p, code: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ward Name</label>
              <input
                required
                placeholder="e.g., Ward 7 – Belapur East"
                value={newWard.name}
                onChange={(e) => setNewWard((p) => ({ ...p, name: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Zone</label>
              <input
                required
                value={newWard.zone}
                onChange={(e) => setNewWard((p) => ({ ...p, zone: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Distance from Depot (km)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                required
                value={newWard.distance_km}
                onChange={(e) => setNewWard((p) => ({ ...p, distance_km: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Latitude</label>
              <input
                type="number"
                step="0.0001"
                required
                value={newWard.latitude}
                onChange={(e) => setNewWard((p) => ({ ...p, latitude: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Longitude</label>
              <input
                type="number"
                step="0.0001"
                required
                value={newWard.longitude}
                onChange={(e) => setNewWard((p) => ({ ...p, longitude: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-civic-700 text-white text-sm font-semibold hover:bg-civic-800"
              >
                Save Ward
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <LoadingSpinner label="Loading municipal wards..." />
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-3.5 px-4 font-semibold">Code</th>
                  <th className="py-3.5 px-4 font-semibold">Ward Name</th>
                  <th className="py-3.5 px-4 font-semibold">Zone</th>
                  <th className="py-3.5 px-4 font-semibold">Depot Distance</th>
                  <th className="py-3.5 px-4 font-semibold">Map Center</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {wards.map((w) => (
                  <tr key={w.id} className={!w.is_active ? 'bg-slate-50 opacity-75' : ''}>
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{w.code}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900 inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-civic-700" />
                      {w.name}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{w.zone}</td>
                    <td className="py-3.5 px-4 font-medium text-slate-900">{w.distance_km} km</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-500">
                      {w.latitude.toFixed(4)}, {w.longitude.toFixed(4)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge
                        status={w.is_active ? 'available' : 'inactive'}
                        label={w.is_active ? 'Active' : 'Inactive'}
                      />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleWard(w)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-100"
                      >
                        {w.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
