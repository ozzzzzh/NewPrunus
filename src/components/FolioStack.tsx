import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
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
  const support =
    started && selected.type === 'course'
      ? `${t('Next: {title}', { title: next.title })} · ${formatDuration(next.minutes, language)}`
      : null;
  const cta = started ? t('Continue') : t('Start');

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
      style={{ paddingTop: hidden.length > 0 ? `${hidden.length * 22 + 6}px` : '8px' }}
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
              top: `${rank * 22}px`,
              left: `${10 + rank * 8}px`,
              right: `${16 - rank * 8}px`,
              zIndex: rank + 1,
              '--strip-rot': `${rank % 2 === 0 ? -1 : 1.3}deg`,
            } as CSSProperties
          }
        >
          <span className="font-mono text-xs tabular-nums text-[var(--folio-muted)]">
            {String(index + 1).padStart(2, '0')}
          </span>
          <span className="folio-serif min-w-0 flex-1 truncate text-xs font-medium leading-none text-[var(--folio-ink)]">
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
          <div className="flex items-start justify-between gap-3">
            <span className="font-mono text-xs tabular-nums text-[var(--folio-muted)]">
              {String(activeIndex + 1).padStart(2, '0')}
            </span>
            {status ? (
              <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--folio-muted)]">
                {status}
              </span>
            ) : null}
          </div>
          <h4 className="folio-serif mt-2 text-[17px] font-semibold leading-snug text-[var(--folio-ink)] sm:text-[18px]">
            <Link
              to={next.href}
              className="focus-ring rounded-md transition-colors hover:text-[var(--folio-moss-deep)]"
            >
              {selected.title}
            </Link>
          </h4>
          {support ? (
            <p className="mt-2 text-[13px] leading-5 text-[var(--folio-muted)]">{support}</p>
          ) : null}
          <div className="mt-4 flex justify-end">
            <Link
              ref={frontActionRef}
              to={next.href}
              className="folio-paper-btn focus-ring h-9 px-3.5 text-[13px]"
            >
              {cta}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}
