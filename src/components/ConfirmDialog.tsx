import { useEffect, useId, useRef } from 'react';
import { AlertTriangle, RotateCcw, Trash2, X } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';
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
  const { t } = useAppPreferences();
  const titleId = `confirm-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  useLockBodyScroll(open);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  // Trap Tab inside the modal, close on Escape, and return focus to the
  // trigger when the dialog closes.
  useEffect(() => {
    if (!open) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusable = () => {
      const dialog = dialogRef.current;
      if (!dialog) return [] as HTMLElement[];
      return Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
    };

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancelRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const inside = Boolean(dialogRef.current?.contains(active));
      if (event.shiftKey && (active === first || !inside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !inside)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKey);
    const frame = window.requestAnimationFrame(() => {
      const dialog = dialogRef.current;
      if (dialog && !dialog.contains(document.activeElement)) {
        focusable()[0]?.focus();
      }
    });
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.cancelAnimationFrame(frame);
      if (previouslyFocused && document.contains(previouslyFocused)) previouslyFocused.focus();
    };
  }, [open]);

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
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-md animate-scale-in rounded-[var(--radius-panel)] border border-[var(--line)] bg-[var(--surface-modal)] p-6 shadow-[var(--shadow-dialog)] sm:p-7"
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
          className="focus-ring absolute right-5 top-5 grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition hover:bg-[var(--surface-hover)] hover:text-slate-200"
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
            className="focus-ring h-11 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-4 text-sm font-medium text-slate-200 transition hover:bg-[var(--surface-hover)]"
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
