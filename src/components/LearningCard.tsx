import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Trash2 } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';
import type { Translator } from '../i18n';
import type { LearningItem } from '../types';
import {
  cn,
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
  const cta = complete ? t('Review') : started ? t('Continue') : t('Start');
  const duration = formatDuration(item.estimatedMinutes, language);
  const statusText =
    progress === 0
      ? item.type === 'quiz'
        ? t('Not attempted yet')
        : t('Not started')
      : progressCaption(item, t);
  const typeLabel = t(TYPE_META[item.type].label);
  const nextStep = getNextLearningStep(item);

  return (
    <article
      className={cn(
        'group relative border-b border-[var(--line)] py-5 last:border-b-0',
        variant === 'dashboard' &&
          started &&
          'border-l-[3px] border-l-brand-400 bg-brand-500/[0.045] pl-4 pr-2 sm:pl-5',
      )}
    >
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
          {variant === 'dashboard' && started && item.type === 'course' ? (
            <p className="mt-1.5 text-sm leading-6 text-slate-300">
              {t('Next: {title}', { title: nextStep.title })} ·{' '}
              {formatDuration(nextStep.minutes, language)}
            </p>
          ) : (
            <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-300">{item.description}</p>
          )}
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
