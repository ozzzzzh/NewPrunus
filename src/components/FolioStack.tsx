import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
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

export function FolioStack({ label, items }: { label: string; items: LearningItem[] }) {
  const { language, t } = useAppPreferences();
  const visible = items.slice(0, 3);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const frontActionRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    setSelectedIndex((index) => Math.min(index, Math.max(0, visible.length - 1)));
  }, [visible.length]);

  if (visible.length === 0) return null;
  const activeIndex = Math.min(selectedIndex, visible.length - 1);
  const selected = visible[activeIndex];
  const hidden = visible
    .map((item, index) => ({ item, index }))
    .filter(({ index }) => index !== activeIndex);
  const started = !isItemComplete(selected) && getItemProgress(selected) > 0;
  const next = getNextLearningStep(selected);
  const status = stackStatus(selected, started, t);
  const cta = started ? t('Continue learning') : t('Start learning');

  const select = (index: number) => {
    if (index === activeIndex) return;
    setSelectedIndex(index);
    window.requestAnimationFrame(() => frontActionRef.current?.focus());
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (visible.length < 2) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    select((activeIndex + delta + visible.length) % visible.length);
  };

  return (
    <div
      role="group"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className="folio-stack"
      style={{ paddingTop: hidden.length > 0 ? `${hidden.length * 28 + 6}px` : '8px' }}
    >
      {hidden.map(({ item, index }, rank) => (
        <button
          key={item.id}
          type="button"
          title={item.title}
          onClick={() => select(index)}
          className="folio-stack-strip focus-ring"
          style={
            {
              top: `${rank * 28}px`,
              left: `${10 + rank * 8}px`,
              right: `${16 - rank * 8}px`,
              zIndex: rank + 1,
              '--strip-rot': `${rank % 2 === 0 ? -0.6 : 0.6}deg`,
              '--strip-bg':
                rank === 0 ? 'var(--folio-stack-back-1)' : 'var(--folio-stack-back-2)',
            } as CSSProperties
          }
        >
          <span className="font-mono text-xs font-medium tabular-nums text-[var(--folio-seal)]">
            {String(index + 1).padStart(2, '0')}
          </span>
          <span className="folio-serif min-w-0 flex-1 truncate text-xs font-semibold leading-none text-[var(--folio-ink)]">
            {item.title}
          </span>
        </button>
      ))}

      <div className="folio-stack-front-wrap">
        <article
          key={selected.id}
          aria-label={`${label}: ${selected.title}`}
          className="folio-paper-front"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-xs font-medium tabular-nums text-[var(--folio-seal)]">
              {String(activeIndex + 1).padStart(2, '0')}
            </span>
            <span className="flex shrink-0 items-center gap-1.5 text-xs tracking-[0.03em] text-[var(--folio-muted)]">
              <span>{t(TYPE_META[selected.type].label)}</span>
              <span aria-hidden="true">·</span>
              <span>{t(selected.level)}</span>
            </span>
          </div>

          <h4 className="folio-serif mt-2 text-[17px] font-semibold leading-snug text-[var(--folio-ink)] sm:text-[18px]">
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
              ref={frontActionRef}
              to={next.href}
              className="folio-paper-btn focus-ring h-9 px-3.5 text-[13px]"
            >
              {cta}
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}
