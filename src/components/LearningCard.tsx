import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, Trash2 } from 'lucide-react';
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
import { ProgressBar } from './Progress';
import { TypeBadge } from './TypeBadge';

function progressCaption(item: LearningItem, t: Translator): string {
  if (item.type === 'quiz') {
    if (item.progress.bestScore === null) return t('Not attempted yet');
    return t('Best {score}% · {count} attempts', {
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
}: {
  item: LearningItem;
  onDelete?: (item: LearningItem) => void;
}) {
  const { t, language } = useAppPreferences();
  const progress = getItemProgress(item);
  const complete = isItemComplete(item);
  const cta = complete ? t('Review') : progress > 0 ? t('Continue') : t('Start');

  return (
    <article className="group relative border-b border-[var(--line)] py-5 last:border-b-0">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <TypeBadge type={item.type} />
            <span className="text-[11px] text-slate-500">{t(item.level)}</span>
            {complete ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                <CheckCircle2 className="h-3 w-3" strokeWidth={2.2} />
                {t('Done')}
              </span>
            ) : null}
          </div>

          <h3 className="mt-2 font-display text-[19px] font-bold leading-snug tracking-tight text-white">
            <Link
              to={`/learn/${item.id}`}
              className="focus-ring rounded-md transition hover:text-brand-100"
            >
              {item.title}
            </Link>
          </h3>
          <p className="mt-1 line-clamp-1 text-sm leading-6 text-slate-400">{item.description}</p>
        </div>

        <div className="flex items-center gap-4 lg:w-[360px] lg:shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-3 text-[11px]">
              <span className="truncate text-slate-500">{progressCaption(item, t)}</span>
              <span className="shrink-0 font-medium text-slate-300">{progress}%</span>
            </div>
            <ProgressBar
              value={progress}
              tone="brand"
              className="mt-2"
              height="h-1.5"
              label={t('{title} progress', { title: item.title })}
            />
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
              <Clock className="h-3 w-3" strokeWidth={1.8} />
              {formatDuration(item.estimatedMinutes, language)}
            </div>
          </div>

          {onDelete ? (
            <button
              type="button"
              onClick={() => onDelete(item)}
              aria-label={t('Delete {title}', { title: item.title })}
              className="focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-full text-slate-500 transition hover:text-rose-300"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.8} />
            </button>
          ) : null}

          <Link
            to={`/learn/${item.id}`}
            className="btn-primary focus-ring inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold"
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
