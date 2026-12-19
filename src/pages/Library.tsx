import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Download,
  Library as LibraryIcon,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LearningCard } from '../components/LearningCard';
import { useAppActions, useAppData, useAppPreferences } from '../context/AppContext';
import { downloadUserDataBackup, parseUserDataBackup } from '../lib/backup';
import { cn, getCompletedPaths, sortByRecent } from '../lib/utils';
import type { LearningItem, LearningType } from '../types';

type FilterValue = 'all' | LearningType;

const FILTERS: { value: FilterValue; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'course', label: 'Courses' },
  { value: 'roadmap', label: 'Roadmaps' },
  { value: 'guide', label: 'Guides' },
  { value: 'quiz', label: 'Quizzes' },
];

export function Library() {
  const { data } = useAppData();
  const { deleteItem, importData, notify } = useAppActions();
  const { t } = useAppPreferences();
  const [filter, setFilter] = useState<FilterValue>('all');
  const [query, setQuery] = useState('');
  const [pendingDelete, setPendingDelete] = useState<LearningItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExport = () => {
    downloadUserDataBackup(data);
    notify(t('Data exported'));
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const incoming = parseUserDataBackup(await file.text());
      if (incoming.items.length === 0) {
        notify(t('The backup file contains no learning items.'));
        return;
      }
      importData(incoming);
      notify(t('Imported {count} paths', { count: incoming.items.length }));
    } catch {
      notify(t('Could not import that backup file.'));
    }
  };

  const counts = useMemo<Record<FilterValue, number>>(
    () => ({
      all: data.items.length,
      course: data.items.filter((item) => item.type === 'course').length,
      roadmap: data.items.filter((item) => item.type === 'roadmap').length,
      guide: data.items.filter((item) => item.type === 'guide').length,
      quiz: data.items.filter((item) => item.type === 'quiz').length,
    }),
    [data.items],
  );

  const normalized = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    const items = data.items.filter((item) => {
      if (filter !== 'all' && item.type !== filter) return false;
      if (!normalized) return true;
      return [item.title, item.topic, item.description, item.tags.join(' ')]
        .join(' ')
        .toLowerCase()
        .includes(normalized);
    });
    return sortByRecent(items);
  }, [data.items, filter, normalized]);

  const hasAny = data.items.length > 0;
  const completed = getCompletedPaths(data);
  const filtersActive = filter !== 'all' || normalized.length > 0;

  const clearFilters = () => {
    setFilter('all');
    setQuery('');
  };

  return (
    <div className="mx-auto max-w-[1600px] px-4 pb-24 pt-8 sm:px-6 sm:pt-10 lg:px-8">
      <div className="flex animate-fade-up flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-300/90">
            {t('Library')}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-[38px] sm:leading-tight">
            {t("Everything you're learning")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400 sm:text-[15px]">
            {t('Every course, roadmap, guide and quiz you generate lives here — with its progress attached.')}
          </p>
        </div>

        {hasAny ? (
          <div className="flex w-fit items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface-faint)] px-3.5 py-2.5 text-xs text-slate-400">
            <span className="font-semibold text-white">{data.items.length}</span>
            {t('paths')}
            <span className="text-slate-600">·</span>
            <span className="font-semibold text-emerald-300">{completed}</span>
            {t('completed')}
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={handleExport}
          disabled={!hasAny}
          className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-3 font-medium text-slate-300 transition hover:bg-[var(--surface-hover)] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={1.9} />
          {t('Export data')}
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-3 font-medium text-slate-300 transition hover:bg-[var(--surface-hover)] hover:text-white"
        >
          <Upload className="h-3.5 w-3.5" strokeWidth={1.9} />
          {t('Import data')}
        </button>
        <span className="text-[11px] leading-5 text-slate-500">
          {t('Progress lives in this browser. Keep a JSON backup before clearing site data.')}
        </span>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => void handleImportFile(event)}
        />
      </div>

      {!hasAny ? (
        <div className="soft-card mt-8 flex animate-fade-up flex-col items-center rounded-[var(--radius-panel)] px-6 py-16 text-center sm:py-20">
          <span className="grid h-16 w-16 place-items-center rounded-2xl border border-brand-400/20 bg-gradient-to-br from-brand-500/20 to-brand-300/10 text-brand-200">
            <LibraryIcon className="h-7 w-7" strokeWidth={1.7} />
          </span>
          <h2 className="mt-5 font-display text-2xl font-bold tracking-tight text-white">
            {t('Your library is waiting')}
          </h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">
            {t('Start with a goal like “React”, “System Design” or “What is GEO” — Skilltrail will turn it into a structured path in seconds.')}
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link
              to="/"
              className="btn-primary focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white"
            >
              <Sparkles className="h-4 w-4" strokeWidth={1.9} />
              {t('Create your first path')}
            </Link>
            <Link
              to="/explore"
              className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-5 text-sm font-medium text-slate-200 transition hover:bg-[var(--surface-hover)]"
            >
              {t('Explore proven paths')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-6 flex animate-fade-up flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="group"
              aria-label={t('Filter library by type')}
              className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--surface-faint)] p-1"
            >
              {FILTERS.map((entry) => {
                const active = filter === entry.value;
                return (
                  <button
                    key={entry.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(entry.value)}
                    className={cn(
                      'focus-ring flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-[13px] font-medium transition',
                      active
                        ? 'tab-active shadow-sm'
                        : 'text-slate-300 hover:bg-[var(--surface-subtle)] hover:text-white',
                    )}
                  >
                    {t(entry.label)}
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-0.5 text-[10px] leading-none',
                        active ? 'bg-slate-200 text-slate-600' : 'bg-[var(--surface-hover)] text-slate-400',
                      )}
                    >
                      {counts[entry.value]}
                    </span>
                  </button>
                );
              })}
            </div>

            <label className="relative block w-full lg:w-72">
              <span className="sr-only">{t('Search your library')}</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('Search your library...')}
                className="h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface-input)] pl-10 pr-10 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-brand-400/70 focus:ring-4 focus:ring-brand-500/10"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={t('Clear search')}
                  className="focus-ring absolute right-2.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-slate-500 transition hover:bg-[var(--surface-hover)] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </label>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 text-xs text-slate-500">
            <span>
              {t('Showing {shown} of {total} paths', {
                shown: filtered.length,
                total: data.items.length,
              })}
            </span>
            {filtersActive ? (
              <button
                type="button"
                onClick={clearFilters}
                className="focus-ring rounded-lg font-medium text-brand-200 transition hover:text-white"
              >
                {t('Clear filters')}
              </button>
            ) : null}
          </div>

          {filtered.length > 0 ? (
            <div className="mt-4 border-t border-[var(--line)]">
              {filtered.map((item) => (
                <LearningCard key={item.id} item={item} onDelete={setPendingDelete} />
              ))}
            </div>
          ) : (
            <div className="soft-card mt-4 flex flex-col items-center rounded-3xl px-6 py-14 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl border border-[var(--line)] bg-[var(--surface-faint)] text-slate-500">
                <Search className="h-6 w-6" strokeWidth={1.7} />
              </span>
              <h2 className="mt-5 text-xl font-bold text-white">
                {t('No paths match these filters')}
              </h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">
                {t('Try a different type or search term. Everything you have generated is still in your library.')}
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="focus-ring mt-5 h-10 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-4 text-sm font-medium text-slate-200 transition hover:bg-[var(--surface-hover)]"
              >
                {t('Clear filters')}
              </button>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title={t('Delete “{title}”?', { title: pendingDelete?.title ?? '' })}
        description={t('This removes the path and its progress from this device. It cannot be undone.')}
        confirmLabel={t('Delete path')}
        cancelLabel={t('Cancel')}
        tone="danger"
        icon="trash"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) deleteItem(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
