/**
 * Display formatting helpers for currency, slots, capacities, and statuses.
 */

export const TIME_SLOTS = [
  { value: 'MORNING', label: 'Morning (06:00 AM – 10:00 AM)' },
  { value: 'AFTERNOON', label: 'Afternoon (11:00 AM – 03:00 PM)' },
  { value: 'EVENING', label: 'Evening (04:00 PM – 08:00 PM)' },
];

export const CAPACITIES = [
  { value: 5000, label: '5,000 Litres (Small Residential)' },
  { value: 10000, label: '10,000 Litres (Standard Society)' },
  { value: 15000, label: '15,000 Litres (Bulk / High-Demand)' },
];

export function formatCurrency(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(num);
}

export function formatSlotLabel(slot) {
  const found = TIME_SLOTS.find((item) => item.value === slot);
  return found ? found.label : slot;
}

export function formatLitres(litres) {
  return `${Number(litres || 0).toLocaleString('en-IN')} L`;
}

export function statusBadgeClass(status) {
  switch ((status || '').toLowerCase()) {
    case 'confirmed':
    case 'available':
    case 'simulated_sent':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'completed':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'pending':
    case 'maintenance':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'cancelled':
    case 'booked':
    case 'unavailable':
    case 'inactive':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}
