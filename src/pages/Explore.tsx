import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Layers,
  Loader2,
  Search,
  Waypoints,
  X,
} from 'lucide-react';
import { useAppActions, useAppPreferences } from '../context/AppContext';
import { CURATED_PACKS } from '../data/packs';
import { PACK_ZH_META } from '../data/packs/zhMeta';
import { generateLocalLearningItem } from '../engine/local';
import { CATEGORY_META, TYPE_META } from '../lib/visuals';
import { cn } from '../lib/utils';
import type { LearningType, TopicPack } from '../types';

const TOPIC_QUERIES: Record<string, string> = {
  frontend: 'Frontend Development',
  react: 'React',
  python: 'Python',
  sql: 'PostgreSQL performance tuning',
  'system-design': 'System Design',
  esp32: 'ESP32 Firmware Development',
  ml: 'Machine Learning',
  devops: 'DevOps',
  dsa: 'Data Structures & Algorithms',
  security: 'Cybersecurity',
  search: 'Search Engine Optimization (SEO)',
};

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

function packDisplay(pack: TopicPack, language: 'en' | 'zh') {
  if (language === 'zh') {
    const zh = PACK_ZH_META[pack.id];
    if (zh) return zh;
  }
  return {
    title: pack.title,
    subtitle: pack.subtitle,
    description: pack.description,
    tags: pack.tags,
  };
}

export function Explore() {
  const { addItem, notify } = useAppActions();
  const { language, t } = useAppPreferences();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const normalized = query.trim().toLowerCase();
  const filtered = CURATED_PACKS.filter((pack) => {
    if (!normalized) return true;
    const display = packDisplay(pack, language);
    return [
      display.title,
      display.subtitle,
      display.description,
      display.tags.join(' '),
      pack.title,
      pack.subtitle,
      pack.description,
      pack.category,
      pack.tags.join(' '),
      pack.keywords.join(' '),
    ]
      .join(' ')
      .toLowerCase()
      .includes(normalized);
  });

  const start = async (pack: TopicPack, type: LearningType) => {
    const key = `${pack.id}:${type}`;
    if (busy) return;
    setBusy(key);
    try {
      await wait(650);
      const topic = TOPIC_QUERIES[pack.id] ?? pack.title;
      const item = generateLocalLearningItem(topic, type, language);
      addItem(item);
      notify(
        t('{type} added to your library', {
          type: t(TYPE_META[type].label),
        }),
      );
      navigate(`/learn/${item.id}`);
    } catch {
      notify(t('Could not build this path. Try again.'));
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6 sm:pt-10 lg:px-8">
      <div className="flex animate-fade-up flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-300/90">
            {t('Explore')}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-[38px] sm:leading-tight">
            {t('Start from a proven path')}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400 sm:text-[15px]">
            {t('{count} hand-built topics, each ready to become a visual roadmap or a practical course in one click. For a guide or quiz, type the topic in the generator.', {
              count: CURATED_PACKS.length,
            })}
          </p>
        </div>

        <label className="relative block w-full md:w-72">
          <span className="sr-only">{t('Search learning paths')}</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Search topics, tags, tools...')}
            className="h-11 w-full rounded-xl border border-white/10 bg-[var(--surface-input)] pl-10 pr-10 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-brand-400/70 focus:ring-4 focus:ring-brand-500/10"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t('Clear search')}
              className="focus-ring absolute right-2.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-slate-500 transition hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </label>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3 text-xs text-slate-500">
        <span>
          {t('Showing {shown} of {total} paths', {
            shown: filtered.length,
            total: CURATED_PACKS.length,
          })}
        </span>
        <span className="hidden items-center gap-2 sm:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
          {t('Every generation stays editable in your library')}
        </span>
      </div>

      {filtered.length > 0 ? (
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((pack, index) => {
            const meta = CATEGORY_META[pack.category];
            const Icon = meta.Icon;
            const display = packDisplay(pack, language);
            const concepts = pack.stages.reduce((sum, stage) => sum + stage.concepts.length, 0);
            const roadmapKey = `${pack.id}:roadmap`;
            const courseKey = `${pack.id}:course`;
            const anyBusy = Boolean(busy);

            return (
              <article
                key={pack.id}
                className="soft-card flex animate-fade-up flex-col rounded-3xl p-5 transition duration-300 hover:border-white/20 sm:p-6"
                style={{ animationDelay: `${Math.min(index * 35, 280)}ms` }}
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={cn(
                      'theme-inverse grid h-12 w-12 shrink-0 place-items-center rounded-2xl border bg-gradient-to-br text-white shadow-lg',
                      meta.border,
                      meta.gradient,
                    )}
                  >
                    <Icon className="h-5 w-5" strokeWidth={1.9} />
                  </span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <span
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-[11px] font-medium',
                        meta.border,
                        meta.softBg,
                        meta.text,
                      )}
                    >
                      {t(pack.category)}
                    </span>
                    <span className="rounded-full border border-white/[0.07] bg-white/[0.025] px-2.5 py-1 text-[11px] font-medium text-slate-400">
                      {t(pack.level)}
                    </span>
                  </div>
                </div>

                <h2 className="mt-5 font-display text-xl font-bold tracking-tight text-white">
                  {display.title}
                </h2>
                <p className="mt-1.5 text-sm font-medium text-brand-200/90">{display.subtitle}</p>
                <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-400">
                  {display.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {display.tags.slice(0, 4).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-white/[0.035] px-2 py-0.5 text-[11px] text-slate-500"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.06] pt-4 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5" strokeWidth={1.8} />
                    {t('{count} stages', { count: pack.stages.length })}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                    {t('{count} milestones', { count: concepts })}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.8} />
                    {t('{count}-question quiz', { count: pack.quiz.length })}
                  </span>
                </div>

                <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => start(pack, 'roadmap')}
                    disabled={anyBusy}
                    className="btn-primary focus-ring flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-70"
                  >
                    {busy === roadmapKey ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Waypoints className="h-4 w-4" strokeWidth={1.9} />
                    )}
                    {busy === roadmapKey ? t('Building...') : t('Start roadmap')}
                  </button>
                  <button
                    type="button"
                    onClick={() => start(pack, 'course')}
                    disabled={anyBusy}
                    className="focus-ring flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] text-sm font-medium text-slate-200 transition hover:border-brand-400/30 hover:bg-white/[0.06] disabled:cursor-wait disabled:opacity-60"
                  >
                    {busy === courseKey ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <BookOpen className="h-4 w-4" strokeWidth={1.9} />
                    )}
                    {busy === courseKey ? t('Building...') : t('As a course')}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="soft-card mt-5 flex flex-col items-center rounded-3xl px-6 py-16 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-slate-500">
            <Search className="h-6 w-6" strokeWidth={1.7} />
          </span>
          <h2 className="mt-5 text-xl font-bold text-white">
            {t('No curated path matches that search')}
          </h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">
            {t('Try a broader term, or type your exact goal in the generator on the dashboard — it works for any topic.')}
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="focus-ring mt-5 h-10 rounded-xl border border-white/10 bg-white/[0.03] px-4 text-sm font-medium text-slate-200 transition hover:bg-white/[0.06]"
          >
            {t('Clear search')}
          </button>
        </div>
      )}
    </div>
  );
}
