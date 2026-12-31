import { Link } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';
import type { Translator } from '../i18n';
import type { LearningItem } from '../types';
import { cn, formatDuration, getCompletedUnits, getItemProgress, getTotalUnits } from '../lib/utils';
import { getNextLearningStep } from '../lib/nextStep';
import { getShortLessonTitle } from '../lib/courseMeta';

function nextStep(item: LearningItem, t: Translator) {
  const step = getNextLearningStep(item);
  if (item.type === 'quiz') {
    return {
      ...step,
      title: t('{count} questions', { count: item.questions.length }),
    };
  }
  return step;
}

function coverProgress(item: LearningItem, t: Translator) {
  if (item.type === 'course') {
    const done = getCompletedUnits(item);
    const total = getTotalUnits(item);
    return {
      filled: total > 0 ? Math.min(12, Math.max(0, Math.round((done / total) * 12))) : 0,
      label: t('{done} / {total} lessons', { done, total }),
    };
  }
  if (item.type === 'quiz') {
    const score = item.progress.bestScore;
    const value = score ?? getItemProgress(item);
    return {
      filled: Math.round((Math.min(100, Math.max(0, value)) / 100) * 12),
      label: score !== null ? t('Best {score}%', { score }) : `${value}%`,
    };
  }
  const progress = getItemProgress(item);
  return {
    filled: Math.round((progress / 100) * 12),
    label: `${progress}%`,
  };
}

export function ContinueLearningCard({ item }: { item: LearningItem }) {
  const { language, t } = useAppPreferences();
  const progress = getItemProgress(item);
  const next = nextStep(item, t);
  const cover = coverProgress(item, t);

  return (
    <section aria-labelledby="continue-learning-title" className="folio-cover">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1">
            <h2
              id="continue-learning-title"
              className="font-display text-[22px] font-semibold leading-[1.28] tracking-[-0.01em] text-[var(--folio-ink)] sm:text-[24px]"
              style={{ fontFamily: 'var(--font-editorial)' }}
            >
              <Link
                to={next.href}
                className="focus-ring rounded-md transition-colors hover:text-[var(--folio-moss-deep)]"
              >
                {item.title}
              </Link>
            </h2>
            <div className="folio-stub mt-4 flex items-center gap-2.5 py-2.5 text-[13px]">
              <span className="shrink-0 whitespace-nowrap text-[12px] text-[var(--folio-muted)]">
                {t('Next')}
              </span>
              <span
                title={next.title}
                className="min-w-0 flex-1 truncate font-medium leading-5 text-[var(--folio-ink)]"
              >
                {getShortLessonTitle(next.title)}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[var(--folio-muted)]">
                <Clock className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
                {formatDuration(next.minutes, language)}
              </span>
            </div>
          </div>
          <Link
            to={next.href}
            className="btn-primary focus-ring inline-flex h-11 shrink-0 items-center justify-center rounded-xl px-5 text-sm font-semibold"
          >
            {t('Continue learning')}
          </Link>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(Math.min(100, Math.max(0, progress)))}
            aria-label={t('{title} progress', { title: item.title })}
            className="flex max-w-[280px] flex-1 items-center gap-1"
          >
            {Array.from({ length: 12 }, (_, index) => (
              <span
                key={index}
                aria-hidden="true"
                className={cn(
                  'h-1.5 flex-1 rounded-[1px]',
                  index < cover.filled
                    ? 'bg-[var(--folio-moss)]'
                    : 'bg-[var(--folio-paper-3)]',
                )}
              />
            ))}
          </div>
          <span className="shrink-0 font-mono text-[13px] tabular-nums text-[var(--folio-muted)]">
            {cover.label}
          </span>
        </div>
    </section>
  );
}
