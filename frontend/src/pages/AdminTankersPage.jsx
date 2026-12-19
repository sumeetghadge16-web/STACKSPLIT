import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Truck, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { api, clearAdminSession, getAdminToken } from '../services/api';
import { CAPACITIES, formatLitres } from '../utils/formatters';
import AdminNav from '../components/AdminNav';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';

export default function AdminTankersPage() {
  const navigate = useNavigate();
  const token = getAdminToken();

  const [tankers, setTankers] = useState([]);
  const [wards, setWards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [newTanker, setNewTanker] = useState({
    tanker_code: '',
    registration_number: '',
    capacity_litres: 10000,
    driver_name: '',
    driver_phone: '',
    ward_id: '',
    status: 'available',
    is_active: true,
  });

  useEffect(() => {
    if (!token) {
      navigate('/admin/login');
      return;
    }
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [tData, wData] = await Promise.all([
        api.adminGetTankers(token),
        api.adminGetWards(token),
      ]);
      setTankers(tData);
      setWards(wData);
      if (wData.length > 0 && !newTanker.ward_id) {
        setNewTanker((prev) => ({ ...prev, ward_id: String(wData[0].id) }));
      }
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
      await api.adminCreateTanker(token, {
        ...newTanker,
        capacity_litres: Number(newTanker.capacity_litres),
        ward_id: Number(newTanker.ward_id),
      });
      setSuccess(`Tanker ${newTanker.tanker_code.toUpperCase()} added successfully.`);
      setShowAdd(false);
      setNewTanker({
        tanker_code: '',
        registration_number: '',
        capacity_litres: 10000,
        driver_name: '',
        driver_phone: '',
        ward_id: wards[0] ? String(wards[0].id) : '',
        status: 'available',
        is_active: true,
      });
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleQuickUpdate(tankerId, patch) {
    setError('');
    setSuccess('');
    try {
      await api.adminUpdateTanker(token, tankerId, patch);
      setSuccess('Tanker configuration updated.');
      loadData();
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
            <h1 className="text-2xl font-extrabold text-slate-900">Tanker Fleet Management</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Add municipal tankers, assign them to wards, and toggle operational availability.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd((p) => !p)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-civic-700 text-white text-sm font-semibold hover:bg-civic-800"
          >
            <Plus className="w-4 h-4" />
            {showAdd ? 'Cancel' : 'Add New Tanker'}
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tanker Code</label>
              <input
                required
                placeholder="e.g., TNK-13"
                value={newTanker.tanker_code}
                onChange={(e) => setNewTanker((p) => ({ ...p, tanker_code: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registration Number
              </label>
              <input
                required
                placeholder="e.g., MH-46-WT-1013"
                value={newTanker.registration_number}
                onChange={(e) =>
                  setNewTanker((p) => ({ ...p, registration_number: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Capacity</label>
              <select
                value={newTanker.capacity_litres}
                onChange={(e) =>
                  setNewTanker((p) => ({ ...p, capacity_litres: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {CAPACITIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Driver Name</label>
              <input
                required
                placeholder="Driver full name"
                value={newTanker.driver_name}
                onChange={(e) => setNewTanker((p) => ({ ...p, driver_name: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Driver Phone (10 digits)
              </label>
              <input
                required
                maxLength={10}
                placeholder="9820100099"
                value={newTanker.driver_phone}
                onChange={(e) => setNewTanker((p) => ({ ...p, driver_phone: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Assigned Ward
              </label>
              <select
                value={newTanker.ward_id}
                onChange={(e) => setNewTanker((p) => ({ ...p, ward_id: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {wards.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-civic-700 text-white text-sm font-semibold hover:bg-civic-800"
              >
                Save Tanker
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <LoadingSpinner label="Loading municipal tanker fleet..." />
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-3.5 px-4 font-semibold">Tanker</th>
                  <th className="py-3.5 px-4 font-semibold">Capacity</th>
                  <th className="py-3.5 px-4 font-semibold">Driver</th>
                  <th className="py-3.5 px-4 font-semibold">Assigned Ward</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tankers.map((t) => (
                  <tr key={t.id} className={!t.is_active ? 'bg-slate-50/80 opacity-75' : ''}>
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                        <Truck className="w-4 h-4 text-civic-700" />
                        {t.tanker_code}
                      </span>
                      <span className="block text-xs text-slate-500">{t.registration_number}</span>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-800">
                      {formatLitres(t.capacity_litres)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="block text-slate-900">{t.driver_name}</span>
                      <span className="text-xs text-slate-500">{t.driver_phone}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        aria-label={`Assign ward for ${t.tanker_code}`}
                        value={t.ward_id}
                        onChange={(e) =>
                          handleQuickUpdate(t.id, { ward_id: Number(e.target.value) })
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs bg-white"
                      >
                        {wards.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={t.is_active ? t.status : 'inactive'} />
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <select
                        aria-label={`Status for ${t.tanker_code}`}
                        value={t.status}
                        onChange={(e) => handleQuickUpdate(t.id, { status: e.target.value })}
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs bg-white"
                      >
                        <option value="available">Available</option>
                        <option value="maintenance">Maintenance</option>
                        <option value="inactive">Inactive</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleQuickUpdate(t.id, { is_active: !t.is_active })}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-100"
                      >
                        {t.is_active ? 'Disable' : 'Enable'}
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
