import { CheckCircle2 } from 'lucide-react';
import { useAppToastMessage } from '../context/AppContext';

export function Toast() {
  const toast = useAppToastMessage();

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-6 z-[80] flex justify-center px-4"
      role="status"
      aria-live="polite"
    >
      {toast ? (
        <div
          key={toast.id}
          className="flex max-w-md animate-fade-up items-center gap-2.5 rounded-2xl border border-[var(--line)] bg-[var(--surface-toast)] px-4 py-3 text-sm font-medium text-slate-100 shadow-[var(--shadow-toast)]"
        >
          <CheckCircle2 className="h-[18px] w-[18px] shrink-0 text-brand-300" strokeWidth={2} />
          <span>{toast.message}</span>
        </div>
      ) : null}
    </div>
  );
}
