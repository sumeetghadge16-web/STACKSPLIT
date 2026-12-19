import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ label = 'Loading data...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-slate-600 gap-3">
      <Loader2 className="w-7 h-7 animate-spin text-civic-600" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}
