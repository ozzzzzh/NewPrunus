import { useEffect, type ReactNode } from 'react';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';

export function SideDrawer({
  open,
  onClose,
  children,
  ariaLabel = 'Details',
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  ariaLabel?: string;
}) {
  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={ariaLabel}>
      <div
        className="absolute inset-0 animate-fade-in bg-slate-950/80"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-xl animate-slide-left flex-col border-l border-[var(--line)] bg-[var(--surface-drawer)] shadow-[var(--shadow-drawer)]">
        <div className="custom-scroll flex-1 overflow-y-auto">{children}</div>
      </aside>
    </div>
  );
}
