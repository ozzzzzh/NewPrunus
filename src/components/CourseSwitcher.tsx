import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAppPreferences } from '../context/AppContext';
import type { Translator } from '../i18n';
import type { LearningItem } from '../types';
import { getNextLearningStep } from '../lib/nextStep';
import {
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
  const panelId = useId();

  useEffect(() => {
    setSelectedIndex((index) => Math.min(index, Math.max(0, visible.length - 1)));
  }, [visible.length]);

  if (visible.length === 0) return null;
  const activeIndex = Math.min(selectedIndex, visible.length - 1);
  const selected = visible[activeIndex];
  const started = !isItemComplete(selected) && getItemProgress(selected) > 0;
  const next = getNextLearningStep(selected);
  const status = stackStatus(selected, started, t);
  const cta = started ? t('Continue learning') : t('Start learning');

  const select = (index: number) => {
    setSelectedIndex(index);
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (visible.length < 2) return;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (activeIndex + 1) % visible.length;
    else if (event.key === 'ArrowLeft') nextIndex = (activeIndex - 1 + visible.length) % visible.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = visible.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    setSelectedIndex(nextIndex);
    window.requestAnimationFrame(() => {
      document.getElementById(`${panelId}-tab-${nextIndex}`)?.focus();
    });
  };

  return (
    <div>
      {visible.length > 1 ? (
        <div
          role="tablist"
          aria-label={label}
          onKeyDown={handleTabKeyDown}
          className="mb-3 flex flex-wrap gap-1 rounded-xl bg-[var(--folio-paper-3)] p-1"
        >
          {visible.map((item, index) => {
            const active = index === activeIndex;
            return (
              <button
                key={item.id}
                id={`${panelId}-tab-${index}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={panelId}
                tabIndex={active ? 0 : -1}
                onClick={() => select(index)}
                className="course-switcher-tab focus-ring"
              >
                {item.title}
              </button>
            );
          })}
        </div>
      ) : null}

      <article
        id={panelId}
        role={visible.length > 1 ? 'tabpanel' : undefined}
        aria-labelledby={visible.length > 1 ? `${panelId}-tab-${activeIndex}` : undefined}
        key={selected.id}
        className="course-switcher-card"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="flex shrink-0 items-center gap-1.5 text-xs tracking-[0.03em] text-[var(--folio-muted)]">
            <span>{t(TYPE_META[selected.type].label)}</span>
            <span aria-hidden="true">·</span>
            <span>{t(selected.level)}</span>
          </span>
        </div>

        <h4 className="folio-serif mt-2 text-[18px] font-semibold leading-snug text-[var(--folio-ink)] sm:text-[19px]">
          <Link
            to={next.href}
            className="focus-ring rounded-md transition-colors hover:text-[var(--folio-moss-deep)]"
          >
            {selected.title}
          </Link>
        </h4>

        <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-[var(--folio-muted)]">
          {selected.description}
        </p>

        {started && selected.type === 'course' ? (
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
            to={next.href}
            className="folio-paper-btn focus-ring h-9 px-3.5 text-[13px]"
          >
            {cta}
          </Link>
        </div>
      </article>
    </div>
  );
}
