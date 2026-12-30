import { useEffect, useState, type ReactNode } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';
import { cn } from '../lib/utils';

type Tone = 'brand' | 'sky' | 'emerald' | 'amber';

const TONES: Record<
  Tone,
  { panel: string; icon: string; bar: string; dot: string; stepActive: string }
> = {
  brand: {
    panel: 'border-brand-400/20 bg-brand-500/[0.06]',
    icon: 'border-brand-400/20 bg-brand-500/10 text-brand-200',
    bar: 'from-brand-400 via-fuchsia-400 to-accent-400',
    dot: 'bg-brand-300',
    stepActive: 'border-brand-400/30 bg-brand-500/10 text-white',
  },
  sky: {
    panel: 'border-sky-400/20 bg-sky-500/[0.06]',
    icon: 'border-sky-400/20 bg-sky-500/10 text-sky-200',
    bar: 'from-sky-400 via-cyan-400 to-brand-400',
    dot: 'bg-sky-300',
    stepActive: 'border-sky-400/30 bg-sky-500/10 text-white',
  },
  emerald: {
    panel: 'border-emerald-400/20 bg-emerald-500/[0.05]',
    icon: 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200',
    bar: 'from-emerald-400 via-teal-400 to-sky-400',
    dot: 'bg-emerald-300',
    stepActive: 'border-emerald-400/30 bg-emerald-500/10 text-white',
  },
  amber: {
    panel: 'border-amber-400/20 bg-amber-500/[0.06]',
    icon: 'border-amber-400/20 bg-amber-500/10 text-amber-200',
    bar: 'from-amber-400 via-orange-400 to-brand-400',
    dot: 'bg-amber-300',
    stepActive: 'border-amber-400/30 bg-amber-500/10 text-white',
  },
};

/**
 * Visible "still working" feedback for long LLM operations. It shows elapsed
 * seconds, a time-based progress bar that never claims completion, rotating
 * status hints and optional step chips, so a slow provider never looks stuck.
 */
export function GenerationProgress({

  title,
  description,
  tone = 'brand',
  steps,
  activeStep,
  hints,
  className,
  children,
}: {
  title: string;
  description?: string;
  tone?: Tone;
  steps?: string[];
  /** Overrides the time-based step progression for callers that track phases. */
  activeStep?: number;
  hints?: string[];
  className?: string;
  children?: ReactNode;
}) {
  const { t } = useAppPreferences();
  const [mountedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const tick = () => setElapsed(Math.floor((Date.now() - mountedAt) / 1000));
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [mountedAt]);

  const styles = TONES[tone];
  const rotatingHints = hints ?? [
    t('Sending the request to the model...'),
    t('The model is drafting the content...'),
    t('Still generating; longer content can take a little longer...'),
  ];
  const hint = rotatingHints[Math.floor(elapsed / 5) % rotatingHints.length];
  const currentStep =
    steps && steps.length > 0
      ? activeStep ?? Math.min(steps.length - 1, Math.floor(elapsed / 4))
      : undefined;
  // Moves quickly at first and approaches 92% over time, never showing 100%
  // while the request is still in flight.
  const percent = Math.min(92, Math.max(4, Math.round(92 * (1 - Math.exp(-elapsed / 25)))));

  return (
    <div
      className={cn('animate-fade-in rounded-2xl border p-5 sm:p-6', styles.panel, className)}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'grid h-10 w-10 shrink-0 place-items-center rounded-2xl border',
            styles.icon,
          )}
          aria-hidden="true"
        >
          <Loader2 className="h-4 w-4 animate-spin" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">{title}</p>
          {description ? (
            <p className="mt-0.5 text-xs leading-5 text-slate-400">{description}</p>
          ) : null}
        </div>
      </div>

      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--surface-hover)]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={title}
      >
        <div
          className="relative h-full overflow-hidden rounded-full"
          style={{ width: `${percent}%`, transition: 'width 600ms var(--ease-standard)' }}
        >
          <div className={cn('absolute inset-0 rounded-full bg-gradient-to-r', styles.bar)} />
          <div
            className="animate-progress-slide absolute inset-y-0 left-0 w-1/3 rounded-full bg-white/30"
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span className="flex min-w-0 items-center gap-1.5" aria-hidden="true">
          <span className={cn('h-1.5 w-1.5 shrink-0 animate-pulse rounded-full', styles.dot)} />
          <span className="truncate">{hint}</span>
        </span>
        <span className="shrink-0 tabular-nums" aria-hidden="true">
          {t('{seconds}s elapsed', { seconds: elapsed })}
        </span>
      </div>

      {steps && steps.length > 0 ? (
        <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
          {steps.map((step, index) => {
            const done = currentStep !== undefined && index < currentStep;
            const active = index === currentStep;
            return (
              <div
                key={step}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] leading-tight transition duration-300',
                  done
                    ? 'border-emerald-400/15 bg-emerald-500/[0.06] text-emerald-200/90'
                    : active
                      ? styles.stepActive
                      : 'border-[var(--line-subtle)] bg-[var(--surface-faint)] text-slate-500',
                )}
              >
                {done ? (
                  <Check className="h-3 w-3 shrink-0" strokeWidth={2.6} />
                ) : active ? (
                  <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                ) : (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-600" />
                )}
                <span className="truncate">{step}</span>
              </div>
            );
          })}
        </div>
      ) : null}

      {elapsed >= 20 ? (
        <p className="mt-2.5 text-[11px] leading-5 text-slate-500" role="note">
          {elapsed >= 60
            ? t(
                'Still generating — longer content can take a minute or more. The result is saved automatically when ready.',
              )
            : t(
                'Still generating — longer content can take a little longer. Thanks for your patience.',
              )}
        </p>
      ) : null}

      {children}
    </div>
  );
}
