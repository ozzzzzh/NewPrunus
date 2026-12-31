import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { useAppPreferences } from '../context/AppContext';
import type { Translator } from '../i18n';
import type { LearningItem } from '../types';
import { getNextLearningStep } from '../lib/nextStep';
import {
  getShortCourseName,
  getShortLessonTitle,
  getTopicTags,
} from '../lib/courseMeta';
import {
  cn,
  formatDuration,
  getCompletedUnits,
  getItemProgress,
  getTotalUnits,
  isItemComplete,
} from '../lib/utils';

interface ProgressInfo {
  value: number;
  label: string;
}

function getProgressInfo(
  item: LearningItem,
  started: boolean,
  t: Translator,
): ProgressInfo | null {
  if (!started) return null;
  if (item.type === 'course') {
    const done = getCompletedUnits(item);
    const total = getTotalUnits(item);
    return {
      value: total > 0 ? Math.min(100, Math.max(0, Math.round((done / total) * 100))) : 0,
      label: `${done}/${total}`,
    };
  }
  if (item.type === 'quiz') {
    const score = item.progress.bestScore;
    if (score === null) return null;
    return {
      value: Math.min(100, Math.max(0, score)),
      label: t('Best {score}%', { score }),
    };
  }
  return null;
}

export function CourseSwitcher({ label, items }: { label: string; items: LearningItem[] }) {
  const { language, t } = useAppPreferences();
  const itemSignature = items.map((item) => item.id).join('|');
  const [selectedId, setSelectedId] = useState(() => items[0]?.id ?? '');
  const [stackIds, setStackIds] = useState<string[]>(() => items.slice(0, 3).map((item) => item.id));
  const [moreOpen, setMoreOpen] = useState(false);
  const [query, setQuery] = useState('');
  const stackRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    const ids = items.map((item) => item.id);
    const valid = new Set(ids);
    setStackIds((previous) => {
      const kept = previous.filter((id) => valid.has(id));
      for (const id of ids) {
        if (kept.length >= 3) break;
        if (!kept.includes(id)) kept.push(id);
      }
      return kept;
    });
    setSelectedId((previous) => (valid.has(previous) ? previous : (ids[0] ?? '')));
    setMoreOpen(false);
    setQuery('');
    // The signature captures identity/order changes without reacting to new array references.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemSignature]);

  useEffect(() => {
    if (!moreOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (stackRef.current && !stackRef.current.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreOpen]);

  if (items.length === 0) return null;

  const frontItem = items.find((item) => item.id === selectedId) ?? items[0];
  const backItems = stackIds
    .filter((id) => id !== frontItem.id)
    .map((id) => items.find((item) => item.id === id))
    .filter((item): item is LearningItem => Boolean(item))
    .slice(0, 2);
  const visibleTabs = [frontItem, ...backItems];
  const displayedIds = new Set(visibleTabs.map((item) => item.id));
  const overflowItems = items.filter((item) => !displayedIds.has(item.id));
  const moreCount = overflowItems.length;
  const showSearch = items.length >= 15;

  const tabId = (id: string) => `${panelId}-tab-${id}`;

  const selectCourse = (id: string) => {
    setMoreOpen(false);
    setQuery('');
    if (id !== frontItem.id) {
      setStackIds((previous) =>
        [id, frontItem.id, ...previous.filter((value) => value !== id && value !== frontItem.id)].slice(
          0,
          3,
        ),
      );
      setSelectedId(id);
    }
    window.requestAnimationFrame(() => document.getElementById(tabId(id))?.focus());
  };

  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const options = visibleTabs.map((item) => item.id);
    let offset: number | null = null;
    if (event.key === 'ArrowRight') offset = 1;
    else if (event.key === 'ArrowLeft') offset = options.length - 1;
    else if (event.key === 'Home') offset = 0;
    else if (event.key === 'End') offset = options.length - 1;
    if (offset === null) return;
    event.preventDefault();
    const nextId = options[(0 + offset) % options.length];
    if (nextId) selectCourse(nextId);
  };

  const trimmedQuery = query.trim().toLowerCase();
  const filteredOverflow = overflowItems.filter((item) => {
    if (!trimmedQuery) return true;
    return `${item.title} ${getShortCourseName(item, language)} ${getTopicTags(item, language).join(' ')}`
      .toLowerCase()
      .includes(trimmedQuery);
  });

  const started = !isItemComplete(frontItem) && getItemProgress(frontItem) > 0;
  const next = getNextLearningStep(frontItem);
  const progress = getProgressInfo(frontItem, started, t);
  const cta = started ? t('Continue learning') : t('Start learning');
  const tags = getTopicTags(frontItem, language).slice(0, 3);
  const single = backItems.length === 0 && moreCount === 0;

  return (
    <div
      ref={stackRef}
      role="group"
      aria-label={label}
      className={cn(
        'course-stack',
        single && 'course-stack--single',
        backItems.length === 0 && 'course-stack--shallow',
      )}
    >
      <div className="paper-tabs">
        <div
          role="tablist"
          aria-label={label}
          onKeyDown={handleTabKeyDown}
          className="flex h-full shrink-0 items-end gap-1"
        >
          {visibleTabs.map((item, index) => {
            const active = index === 0;
            return (
              <button
                key={item.id}
                id={tabId(item.id)}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={panelId}
                tabIndex={active ? 0 : -1}
                title={item.title}
                onClick={() => selectCourse(item.id)}
                className={cn(
                  'paper-tab focus-ring',
                  active ? 'paper-tab--active' : 'paper-tab--rest',
                )}
              >
                {getShortCourseName(item, language)}
              </button>
            );
          })}
        </div>

        {moreCount > 0 ? (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            aria-controls={`${panelId}-more`}
            onClick={() => {
              setMoreOpen((open) => !open);
              setQuery('');
            }}
            className="paper-tab paper-tab--more focus-ring"
          >
            {t('{count} more', { count: moreCount })}
          </button>
        ) : null}
      </div>

      {backItems.map((item, index) => {
        const rank = index + 1;
        return (
          <div
            key={item.id}
            aria-hidden="true"
            data-rank={rank}
            className="paper-page paper-page--back"
          />
        );
      })}

      <article
        key={frontItem.id}
        id={panelId}
        data-rank={0}
        role="tabpanel"
        aria-labelledby={tabId(frontItem.id)}
        className="paper-page paper-page--front"
        style={{ '--tab-height': '38px' } as CSSProperties}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded-md border border-[var(--folio-hairline)] bg-[var(--folio-paper-2)] px-2 py-1 text-xs font-medium leading-none text-[var(--folio-ink)]"
            >
              {tag}
            </span>
          ))}
        </div>

        <h4 className="folio-serif mt-2 text-[18px] font-semibold leading-snug text-[var(--folio-ink)] sm:text-[19px]">
          <Link
            to={next.href}
            className="focus-ring rounded-md transition-colors hover:text-[var(--folio-muted)]"
          >
            {frontItem.title}
          </Link>
        </h4>

        <p className="mt-1.5 line-clamp-2 text-[13px] leading-[18px] text-[var(--folio-muted)]">
          {frontItem.description}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-2">
          {progress ? (
            <div className="flex min-w-0 shrink-0 items-center gap-2">
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress.value)}
                aria-label={t('{title} progress', { title: frontItem.title })}
                className="h-[5px] w-[140px] overflow-hidden rounded-full bg-[var(--folio-progress-track)]"
              >
                <div
                  className="h-full rounded-full bg-[var(--folio-progress-fill)]"
                  style={{ width: `${progress.value}%` }}
                />
              </div>
              <span className="font-mono text-[11px] tabular-nums text-[var(--folio-muted)]">
                {progress.label}
              </span>
            </div>
          ) : null}

          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-4">
            {started && frontItem.type === 'course' ? (
              <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
                <span className="shrink-0 whitespace-nowrap text-[12px] text-[var(--folio-muted)]">
                  {t('Next')}
                </span>
                <span
                  title={next.title}
                  className="min-w-0 max-w-[360px] truncate text-[13px] font-medium leading-5 text-[var(--folio-muted)]"
                >
                  {getShortLessonTitle(next.title)}
                </span>
                <span className="shrink-0 whitespace-nowrap rounded-md border border-[var(--folio-hairline)] bg-[var(--folio-paper-2)] px-2 py-1 text-[12px] leading-none text-[var(--folio-muted)]">
                  {formatDuration(next.minutes, language)}
                </span>
              </div>
            ) : null}

            <Link
              to={next.href}
              className="btn-primary focus-ring inline-flex h-11 shrink-0 items-center justify-center rounded-xl px-4 text-sm font-semibold"
            >
              {cta}
            </Link>
          </div>
        </div>
      </article>

      {moreOpen && moreCount > 0 ? (
        <div
          id={`${panelId}-more`}
          role="dialog"
          aria-label={t('{count} more', { count: moreCount })}
          className="course-more-panel"
        >
          {showSearch ? (
            <div className="sticky top-0 z-10 border-b border-[var(--folio-hairline)] bg-[var(--folio-paper)] px-3 py-2">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('Search courses')}
                aria-label={t('Search courses')}
                className="h-8 w-full rounded-lg border border-[var(--folio-hairline)] bg-[var(--folio-paper-2)] px-2.5 text-[13px] text-[var(--folio-ink)] outline-none placeholder:text-[var(--folio-muted)] focus:border-[var(--folio-line-strong)]"
              />
            </div>
          ) : null}

          <div className="py-1">
            {filteredOverflow.length > 0 ? (
              filteredOverflow.map((item) => {
                const itemStarted = !isItemComplete(item) && getItemProgress(item) > 0;
                const itemProgress = getProgressInfo(item, itemStarted, t);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectCourse(item.id)}
                    className="focus-ring flex h-11 w-full items-center justify-between gap-4 px-4 text-left transition-colors hover:bg-[var(--folio-paper-2)]"
                  >
                    <span className="min-w-0 text-[13px] font-medium text-[var(--folio-ink)]">
                      {getShortCourseName(item, language)}
                    </span>
                    <span
                      className="block h-[3px] w-20 shrink-0 overflow-hidden rounded-full bg-[var(--folio-progress-track)]"
                      aria-hidden="true"
                    >
                      {itemProgress ? (
                        <span
                          className="block h-full rounded-full bg-[var(--folio-progress-fill)]"
                          style={{ width: `${itemProgress.value}%` }}
                        />
                      ) : null}
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="px-4 py-5 text-center text-[13px] text-[var(--folio-muted)]">
                {t('No matching courses')}
              </p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
