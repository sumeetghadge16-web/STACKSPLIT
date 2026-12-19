import { statusBadgeClass } from '../utils/formatters';

export default function StatusBadge({ status, label }) {
  const display = label || (status || 'unknown').replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${statusBadgeClass(
        status
      )}`}
    >
      {display}
    </span>
  );
}
