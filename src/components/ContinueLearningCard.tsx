import { Link } from 'react-router-dom';
import { ArrowRight, Clock } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';
import type { Translator } from '../i18n';
import type { LearningItem } from '../types';
import {
  formatDuration,
  getCompletedUnits,
  getItemProgress,
  getTotalUnits,
} from '../lib/utils';
import { ProgressBar } from './Progress';

function nextStep(item: LearningItem, t: Translator) {
  if (item.type === 'course') {
    const done = new Set(item.progress.completedLessonIds);
    for (const module of item.modules) {
      for (const lesson of module.lessons) {
        if (done.has(lesson.id)) continue;
        return {
          title: lesson.title,
          minutes: Math.max(1, Math.round(Number(lesson.minutes) || 20)),
          href: `/learn/${item.id}?lesson=${encodeURIComponent(lesson.id)}`,
        };
      }
    }
    return { title: item.title, minutes: item.estimatedMinutes, href: `/learn/${item.id}` };
  }
  if (item.type === 'quiz') {
    return {
      title: t('{count} questions', { count: item.questions.length }),
      minutes: item.estimatedMinutes,
      href: `/learn/${item.id}`,
    };
  }
  return { title: item.title, minutes: item.estimatedMinutes, href: `/learn/${item.id}` };
}

function progressText(item: LearningItem, t: Translator): string {
  if (item.type === 'quiz') {
    if (item.progress.bestScore === null) return t('Not attempted yet');
    return t('Best {score}%, {count} attempts', {
      score: item.progress.bestScore,
      count: item.progress.attempts,
    });
  }
  if (item.type === 'course') {
    return t('{done} of {total} lessons', {
      done: getCompletedUnits(item),
      total: getTotalUnits(item),
    });
  }
  return `${getCompletedUnits(item)} / ${getTotalUnits(item)}`;
}

export function ContinueLearningCard({ item }: { item: LearningItem }) {
  const { language, t } = useAppPreferences();
  const progress = getItemProgress(item);
  const next = nextStep(item, t);

  return (
    <section
      aria-labelledby="continue-learning-title"
      className="rounded-[24px] border border-brand-400/25 border-l-[3px] border-l-brand-400 bg-[var(--surface-card)] p-5 shadow-[var(--elev-1)] sm:p-7"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.12em] text-brand-300">
            {t('Continue learning')}
          </p>
          <h2
            id="continue-learning-title"
            className="mt-1.5 font-display text-[20px] font-semibold leading-snug tracking-tight text-white sm:text-[22px]"
          >
            <Link
              to={next.href}
              className="focus-ring rounded-md transition hover:text-brand-100"
            >
              {item.title}
            </Link>
          </h2>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-300">
            <span>{t('Next: {title}', { title: next.title })}</span>
            <span className="text-slate-500" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Clock className="h-3.5 w-3.5" strokeWidth={1.9} />
              {formatDuration(next.minutes, language)}
            </span>
          </p>
          <div className="mt-4 flex max-w-md items-center gap-3">
            <ProgressBar
              value={progress}
              tone="brand"
              className="flex-1"
              height="h-1.5"
              label={t('{title} progress', { title: item.title })}
            />
            <span className="shrink-0 text-xs text-slate-400">{progressText(item, t)}</span>
          </div>
        </div>
        <Link
          to={next.href}
          className="btn-primary focus-ring inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white"
        >
          {t('Continue learning')}
          <ArrowRight className="h-4 w-4" strokeWidth={2} />
        </Link>
      </div>
    </section>
  );
}
