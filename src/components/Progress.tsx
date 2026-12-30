import { useId, type ReactNode } from 'react';
import { clamp, cn } from '../lib/utils';

type Tone = 'brand' | 'sky' | 'emerald' | 'amber';

const TONE_BAR: Record<Tone, string> = {
  brand: 'from-brand-500 via-brand-600 to-brand-400',
  sky: 'from-sky-500 to-cyan-400',
  emerald: 'from-emerald-500 to-teal-400',
  amber: 'from-amber-500 to-orange-400',
};

const TONE_RING: Record<Tone, [string, string]> = {
  brand: ['var(--ring-from)', 'var(--ring-to)'],
  sky: ['var(--ring-from)', 'var(--ring-to)'],
  emerald: ['var(--ring-from)', 'var(--ring-to)'],
  amber: ['var(--ring-from)', 'var(--ring-to)'],
};

export function ProgressBar({
  value,
  tone = 'brand',
  className,
  height = 'h-2',
  label,
}: {
  value: number;
  tone?: Tone;
  className?: string;
  height?: string;
  label?: string;
}) {
  const safeValue = clamp(value);
  return (
    <div
      className={cn('w-full overflow-hidden rounded-full bg-[var(--surface-hover)]', height, className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(safeValue)}
      aria-label={label ?? 'Progress'}
    >
      <div
        className={cn('h-full rounded-full bg-gradient-to-r transition-[width] duration-700 ease-out', TONE_BAR[tone])}
        style={{ width: `${safeValue}%` }}
      />
    </div>
  );
}

export function ProgressRing({
  value,
  size = 76,
  stroke = 6,
  tone = 'brand',
  children,
  label,
  className,
}: {
  value: number;
  size?: number;
  stroke?: number;
  tone?: Tone;
  children?: ReactNode;
  label?: string;
  className?: string;
}) {
  const safeValue = clamp(value);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - safeValue / 100);
  const gradientId = `ring-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [from, to] = TONE_RING[tone];

  return (
    <div
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `${Math.round(safeValue)}% complete`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--progress-track)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        {children ?? (
          <span className="font-display text-sm font-bold text-white">{Math.round(safeValue)}%</span>
        )}
      </div>
    </div>
  );
}
