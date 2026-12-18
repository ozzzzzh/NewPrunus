import { useEffect, useId } from 'react';
import { AlertTriangle, RotateCcw, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import { cn } from '../lib/utils';

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  icon = 'trash',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning';
  icon?: 'trash' | 'reset' | 'warning';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useApp();
  const titleId = `confirm-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  const Icon = icon === 'reset' ? RotateCcw : icon === 'warning' ? AlertTriangle : Trash2;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 animate-fade-in bg-slate-950/80"
        onClick={onCancel}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-md animate-scale-in rounded-[26px] border border-white/10 bg-[var(--surface-modal)] p-6 shadow-[var(--shadow-dialog)] sm:p-7"
      >
        <div
          className={cn(
            'grid h-11 w-11 place-items-center rounded-2xl border',
            tone === 'danger'
              ? 'border-rose-400/20 bg-rose-500/10 text-rose-300'
              : 'border-amber-400/20 bg-amber-500/10 text-amber-300',
          )}
        >
          <Icon className="h-5 w-5" strokeWidth={1.9} />
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label={t('Close dialog')}
          className="focus-ring absolute right-5 top-5 grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition hover:bg-white/[0.06] hover:text-slate-200"
        >
          <X className="h-4 w-4" />
        </button>
        <h2 id={titleId} className="mt-4 text-xl font-bold text-white">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>
        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="focus-ring h-11 rounded-xl border border-white/10 bg-white/[0.03] px-4 text-sm font-medium text-slate-200 transition hover:bg-white/[0.07]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={cn(
              'focus-ring h-11 rounded-xl px-4 text-sm font-semibold text-white shadow-lg transition',
              tone === 'danger'
                ? 'theme-inverse bg-rose-500 shadow-black/30 hover:bg-rose-400'
                : 'theme-inverse bg-amber-500 shadow-black/30 hover:bg-amber-400',
            )}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
