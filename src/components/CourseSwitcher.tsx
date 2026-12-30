import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAppPreferences } from '../context/AppContext';
import type { Translator } from '../i18n';
import type { LearningItem } from '../types';
import { getNextLearningStep } from '../lib/nextStep';
import {
  cn,
  formatDuration,
  getCompletedUnits,
  getItemProgress,
  getTotalUnits,
  isItemComplete,
} from '../lib/utils';
import { TYPE_META } from '../lib/visuals';

function stackStatus(item: LearningItem, started: boolean, t: Translator): string | null {
  if (!started) return null;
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

export function CourseSwitcher({ label, items }: { label: string; items: LearningItem[] }) {
  const { language, t } = useAppPreferences();
  const visible = items.slice(0, 3);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const actionRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    setSelectedIndex((index) => Math.min(index, Math.max(0, visible.length - 1)));
  }, [visible.length]);

  if (visible.length === 0) return null;
  const activeIndex = Math.min(selectedIndex, visible.length - 1);

  const select = (index: number) => {
    if (index === activeIndex) return;
    setSelectedIndex(index);
    window.requestAnimationFrame(() => actionRef.current?.focus());
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (visible.length < 2) return;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (activeIndex + 1) % visible.length;
    else if (event.key === 'ArrowLeft') nextIndex = (activeIndex - 1 + visible.length) % visible.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = visible.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    select(nextIndex);
  };

  return (
    <div
      role="group"
      aria-label={label}
      className={cn('course-stack', visible.length === 1 && 'course-stack--single')}
      onKeyDown={handleKeyDown}
    >
      {visible.map((item, index) => {
        const rank = (index - activeIndex + visible.length) % visible.length;
        const selected = rank === 0;
        const started = !isItemComplete(item) && getItemProgress(item) > 0;
        const next = getNextLearningStep(item);
        const status = stackStatus(item, started, t);
        const cta = started ? t('Continue learning') : t('Start learning');

        return (
          <article
            key={item.id}
            data-rank={rank}
            aria-label={selected ? `${label}: ${item.title}` : undefined}
            className={cn('paper-page', selected ? 'paper-page--front' : 'paper-page--back')}
            style={{ '--tab-height': `${32 + rank * 8}px` } as CSSProperties}
          >
            {selected ? (
              <>
                <div className="flex items-center gap-2 text-xs tracking-[0.03em] text-[var(--folio-muted)]">
                  <span
                    className="inline-block h-0.5 w-5 rounded-full bg-[var(--folio-moss)]"
                    aria-hidden="true"
                  />
                  <span>{t(TYPE_META[item.type].label)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t(item.level)}</span>
                </div>

                <h4 className="folio-serif mt-2 text-[18px] font-semibold leading-snug text-[var(--folio-ink)] sm:text-[19px]">
                  <Link
                    to={next.href}
                    className="focus-ring rounded-md transition-colors hover:text-[var(--folio-muted)]"
                  >
                    {item.title}
                  </Link>
                </h4>

                <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-[var(--folio-muted)]">
                  {item.description}
                </p>

                {started && item.type === 'course' ? (
                  <p className="mt-2 text-[13px] leading-5 text-[var(--folio-ink)]">
                    {t('Next: {title}', { title: next.title })} ·{' '}
                    {formatDuration(next.minutes, language)}
                  </p>
                ) : null}

                <div className="mt-auto flex items-end justify-between gap-3 pt-4">
                  {status ? (
                    <span className="font-mono text-xs tabular-nums text-[var(--folio-muted)]">
                      {status}
                    </span>
                  ) : (
                    <span />
                  )}
                  <Link
                    ref={actionRef}
                    to={next.href}
                    className="folio-paper-btn focus-ring h-9 px-3.5 text-[13px]"
                  >
                    {cta}
                  </Link>
                </div>
              </>
            ) : (
              <button
                type="button"
                title={item.title}
                onClick={() => select(index)}
                className="paper-page-tab focus-ring"
              >
                <span className="truncate">{item.title}</span>
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}
