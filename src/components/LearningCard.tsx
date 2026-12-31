import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Trash2 } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';
import type { Translator } from '../i18n';
import type { LearningItem } from '../types';
import {
  formatDuration,
  getCompletedUnits,
  getItemProgress,
  getTotalUnits,
  isItemComplete,
} from '../lib/utils';
import { getNextLearningStep } from '../lib/nextStep';
import { TYPE_META } from '../lib/visuals';
import { ProgressBar } from './Progress';

function progressCaption(item: LearningItem, t: Translator): string {
  if (item.type === 'quiz') {
    if (item.progress.bestScore === null) return t('Not attempted yet');
    return t('Best {score}%, {count} attempts', {
      score: item.progress.bestScore,
      count: item.progress.attempts,
    });
  }
  const done = getCompletedUnits(item);
  const total = getTotalUnits(item);
  if (item.type === 'course') return t('{done} of {total} lessons', { done, total });
  if (item.type === 'roadmap') return t('{done} of {total} milestones', { done, total });
  return t('{done} of {total} sections read', { done, total });
}

function compactStatus(item: LearningItem, t: Translator): string | null {
  if (item.type === 'quiz') {
    return item.progress.bestScore !== null
      ? t('Best {score}%', { score: item.progress.bestScore })
      : null;
  }
  if (item.type === 'course') {
    const done = getCompletedUnits(item);
    const total = getTotalUnits(item);
    return done > 0 ? `${done}/${total}` : null;
  }
  return null;
}

export function LearningCard({
  item,
  onDelete,
  variant = 'library',
}: {
  item: LearningItem;
  onDelete?: (item: LearningItem) => void;
  variant?: 'dashboard' | 'library';
}) {
  const { t, language } = useAppPreferences();
  const progress = getItemProgress(item);
  const complete = isItemComplete(item);
  const started = progress > 0 && !complete;
  const nextStep = getNextLearningStep(item);

  if (variant === 'dashboard') {
    const status = started ? compactStatus(item, t) : null;
    return (
      <article>
        <Link
          to={`/learn/${item.id}`}
          className="group -mx-3 flex min-h-[60px] items-center justify-between gap-5 rounded-xl px-3 py-4 transition hover:bg-[var(--surface-faint)] focus-visible:bg-[var(--surface-faint)]"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[16px] font-semibold leading-6 tracking-tight text-white">
              {item.title}
            </span>
            {started && item.type === 'course' ? (
              <span className="mt-1 block text-[13px] leading-5 text-slate-400">
                {t('Next: {title}', { title: nextStep.title })} ·{' '}
                {formatDuration(nextStep.minutes, language)}
              </span>
            ) : null}
          </span>
          <span className="flex shrink-0 items-center gap-3">
            {status ? (
              <span className="text-[13px] font-medium tabular-nums text-slate-400">{status}</span>
            ) : null}
            <ArrowRight
              aria-hidden="true"
              className="h-4 w-4 text-slate-500 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100"
              strokeWidth={1.8}
            />
          </span>
        </Link>
      </article>
    );
  }

  const cta = complete ? t('Review') : started ? t('Continue') : t('Start');
  const duration = formatDuration(item.estimatedMinutes, language);
  const statusText =
    progress === 0
      ? item.type === 'quiz'
        ? t('Not attempted yet')
        : t('Not started')
      : progressCaption(item, t);
  const typeLabel = t(TYPE_META[item.type].label);

  return (
    <article className="group relative border-b border-[var(--line)] py-5 last:border-b-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-slate-400">
            <span>
              {typeLabel} · {t(item.level)}
            </span>
            {complete ? (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-300">
                <span aria-hidden="true">·</span>
                <CheckCircle2 className="h-3 w-3" strokeWidth={2.2} />
                {t('Done')}
              </span>
            ) : null}
          </p>
          <h3 className="mt-1.5 font-display text-[17px] font-semibold leading-snug tracking-tight text-white">
            <Link
              to={`/learn/${item.id}`}
              className="focus-ring rounded-md transition hover:text-brand-100"
            >
              {item.title}
            </Link>
          </h3>
          <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-300">{item.description}</p>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-4 sm:w-[300px] sm:justify-end">
          <div className="min-w-0 sm:flex-1">
            <p className="text-xs leading-5 text-slate-400">
              {statusText} · {duration}
            </p>
            {started ? (
              <ProgressBar
                value={progress}
                tone="brand"
                className="mt-2"
                height="h-1"
                label={t('{title} progress', { title: item.title })}
              />
            ) : null}
          </div>

          {onDelete ? (
            <button
              type="button"
              onClick={() => onDelete(item)}
              aria-label={t('Delete {title}', { title: item.title })}
              className="focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:text-rose-300"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.8} />
            </button>
          ) : null}

          <Link
            to={`/learn/${item.id}`}
            className="focus-ring inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-sm font-medium text-brand-200 transition hover:text-white"
          >
            {cta}
            <ArrowRight
              className="h-3.5 w-3.5 transition group-hover:translate-x-0.5"
              strokeWidth={2}
            />
          </Link>
        </div>
      </div>
    </article>
  );
}
