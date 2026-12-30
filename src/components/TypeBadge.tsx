import { useAppPreferences } from '../context/AppContext';
import { cn } from '../lib/utils';
import { TYPE_META } from '../lib/visuals';
import type { LearningType } from '../types';

export function TypeIcon({
  type,
  className,
  iconClassName,
}: {
  type: LearningType;
  className?: string;
  iconClassName?: string;
}) {
  const meta = TYPE_META[type];
  const Icon = meta.Icon;
  return (
    <span
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-xl border',
        meta.softBg,
        meta.border,
        meta.text,
        className ?? 'h-10 w-10',
      )}
      aria-hidden="true"
    >
      <Icon className={iconClassName ?? 'h-[18px] w-[18px]'} strokeWidth={1.9} />
    </span>
  );
}

export function TypeBadge({
  type,
  size = 'sm',
  className,
}: {
  type: LearningType;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const { t } = useAppPreferences();
  const meta = TYPE_META[type];
  const Icon = meta.Icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-medium',
        meta.softBg,
        meta.border,
        meta.text,
        size === 'md' ? 'px-3 py-1.5 text-xs' : 'px-2.5 py-1 text-[11px]',
        className,
      )}
    >
      <Icon className={size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3'} strokeWidth={2.1} />
      {t(meta.label)}
    </span>
  );
}
