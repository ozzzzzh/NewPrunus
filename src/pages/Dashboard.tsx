import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Target,
} from 'lucide-react';
import { ContinueLearningCard } from '../components/ContinueLearningCard';
import { GeneratorCard } from '../components/GeneratorCard';
import { LearningCard } from '../components/LearningCard';
import { OnboardingCard } from '../components/OnboardingCard';
import { ProgressBar } from '../components/Progress';
import { useAppActions, useAppData, useAppPreferences } from '../context/AppContext';
import { CURATED_PACKS } from '../data/packs';
import { getPackDisplay } from '../data/packs/zhMeta';
import { getWeeklyRhythm } from '../lib/studyPlan';
import {
  cn,
  getItemProgress,
  getSupportedData,
  greetingFor,
  isItemComplete,
  sortByRecent,
} from '../lib/utils';
import { CATEGORY_META } from '../lib/visuals';
import type { TopicPack } from '../types';

const STARTER_IDS = ['frontend', 'sql', 'search'];

export const STARTERS = STARTER_IDS.map((id) =>
  CURATED_PACKS.find((pack) => pack.id === id),
).filter((pack): pack is TopicPack => Boolean(pack));

const FEATURES = [
  {
    Icon: BookOpen,
    title: 'Two ways to learn',
    text: 'Courses for depth, quizzes for proof.',
  },
  {
    Icon: Target,
    title: 'Progress that sticks',
    text: 'Every lesson, practice answer and quiz score saves automatically.',
  },
  {
    Icon: Sparkles,
    title: 'Any goal, outlined',
    text: 'Popular topics are hand-crafted. Anything else gets a practice-first learning plan.',
  },
];

export function Dashboard() {
  const { user, data } = useAppData();
  const { openAuth } = useAppActions();
  const { language, t } = useAppPreferences();
  const now = new Date();
  const firstName = user ? user.name.split(' ')[0] : t('explorer');
  const supportedData = getSupportedData(data);
  const sorted = sortByRecent(supportedData.items);
  const hasData = sorted.length > 0;
  const startedItems = sorted.filter(
    (item) => !isItemComplete(item) && getItemProgress(item) > 0,
  );
  const primaryItem = startedItems[0] ?? null;
  const otherItems = primaryItem ? sorted.filter((item) => item.id !== primaryItem.id) : sorted;
  const [generatorOpen, setGeneratorOpen] = useState(() => !primaryItem);
  useEffect(() => {
    // Demo/sign-in workspaces can arrive after the first render. Once a started
    // course exists, make it the primary action and collapse the generator.
    setGeneratorOpen(!primaryItem);
  }, [primaryItem?.id]);
  const greeting = t(greetingFor(now));
  const locale = language === 'zh' ? 'zh-CN' : 'en-US';
  const rhythm = getWeeklyRhythm(supportedData, now, locale);
  const rhythmStat =
    rhythm.minutes > 0
      ? t('{days}/{target} days · {minutes} min studied', {
          days: rhythm.activeDays,
          target: rhythm.targetDays,
          minutes: rhythm.minutes,
        })
      : t('{days}/{target} days · {steps} steps', {
          days: rhythm.activeDays,
          target: rhythm.targetDays,
          steps: rhythm.steps,
        });
  const courseSummary = primaryItem
    ? t('{count} courses · Recently studying: {title}', {
        count: sorted.length,
        title: primaryItem.title,
      })
    : t('{count} courses', { count: sorted.length });

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-7 sm:px-6 sm:pt-8 lg:px-8">
      <div className="grid items-start gap-x-8 gap-y-8 min-[1200px]:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <h1 className="font-display text-[30px] font-bold leading-tight tracking-tight text-white sm:text-[32px]">
              {t('{greeting}, {name}', { greeting, name: firstName })}
            </h1>
            {!user ? (
              <button
                type="button"
                onClick={() => openAuth('signup')}
                className="group inline-flex w-fit items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-slate-400 transition hover:bg-[var(--surface-faint)] hover:text-slate-200"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-brand-400" aria-hidden="true" />
                {t('Guest mode')}
                {hasData ? <span>· {t('paths saved on this device')}</span> : null}
                <span className="font-medium text-brand-200 group-hover:text-white">
                  · {t('Save my work')}
                </span>
              </button>
            ) : null}
          </div>

          <div className="mt-7 space-y-7">
            {primaryItem ? (
              <>
                <ContinueLearningCard item={primaryItem} />

                {generatorOpen ? (
                  <div>
                    <button
                      type="button"
                      aria-expanded="true"
                      onClick={() => setGeneratorOpen(false)}
                      className="focus-ring mb-2.5 inline-flex items-center gap-1.5 rounded-lg px-1 py-1 text-sm font-medium text-slate-400 transition hover:text-white"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {t('Learn something new')}
                      <ChevronUp className="h-3.5 w-3.5" />
                    </button>
                    <GeneratorCard emphasis="secondary" />
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-expanded="false"
                    onClick={() => setGeneratorOpen(true)}
                    className="focus-ring flex w-full items-center justify-between gap-4 rounded-2xl border border-dashed border-[var(--line)] px-5 py-4 text-left transition hover:border-brand-400/35 hover:bg-[var(--surface-faint)]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-500/10 text-brand-300">
                        <Sparkles className="h-4 w-4" strokeWidth={1.9} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[16px] font-semibold text-white">
                          {t('Learn something new')}
                        </span>
                        <span className="mt-0.5 block text-sm text-slate-400">
                          {t('Create another course or quiz for a new goal.')}
                        </span>
                      </span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-brand-200">
                      {t('New plan')}
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </button>
                )}
              </>
            ) : (
              <>
                <GeneratorCard emphasis="primary" />
                <OnboardingCard />
              </>
            )}

            {otherItems.length > 0 ? (
              <section aria-labelledby="all-courses-heading">
                <div className="flex items-end justify-between gap-4 border-b border-[var(--line)] pb-4">
                  <div className="min-w-0">
                    <h2
                      id="all-courses-heading"
                      className="font-display text-[19px] font-semibold tracking-tight text-white"
                    >
                      {t('All courses')}
                    </h2>
                    <p className="mt-1 truncate text-sm text-slate-400">{courseSummary}</p>
                  </div>
                  <Link
                    to="/library"
                    className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-lg text-sm font-medium text-brand-200 transition hover:text-white"
                  >
                    {t('View library')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                <div>
                  {otherItems.map((item) => (
                    <LearningCard key={item.id} item={item} variant="dashboard" />
                  ))}
                </div>
              </section>
            ) : null}

            {primaryItem && <OnboardingCard />}

            {!hasData ? (
              <section className="animate-fade-up" style={{ animationDelay: '130ms' }}>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <h2 className="font-display text-[19px] font-semibold tracking-tight text-white">
                      {t('Not sure where to start?')}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-400">
                      {t('Pick a proven path and turn it into a course from Explore.')}
                    </p>
                  </div>
                  <Link
                    to="/explore"
                    className="focus-ring hidden items-center gap-1.5 rounded-lg text-sm font-medium text-brand-200 transition hover:text-white sm:inline-flex"
                  >
                    {t('Explore all paths')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>

                <div className="mt-5 grid gap-8 border-t border-[var(--line)] pt-6 md:grid-cols-3">
                  {STARTERS.map((pack) => {
                    const meta = CATEGORY_META[pack.category];
                    const Icon = meta.Icon;
                    const display = getPackDisplay(pack, language);
                    return (
                      <Link key={pack.id} to="/explore" className="group block">
                        <div className="flex items-center justify-between gap-3">
                          <span
                            className={cn(
                              'grid h-9 w-9 place-items-center rounded-lg border',
                              meta.border,
                              meta.softBg,
                              meta.text,
                            )}
                          >
                            <Icon className="h-4 w-4" strokeWidth={1.9} />
                          </span>
                          <ArrowUpRight className="h-4 w-4 text-slate-600 transition group-hover:text-brand-300" />
                        </div>
                        <p className="mt-4 text-xs text-slate-400">
                          {t(pack.category)} · {t(pack.level)}
                        </p>
                        <h3 className="mt-1.5 font-display text-[17px] font-semibold tracking-tight text-white">
                          {display.title}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-slate-400">
                          {display.subtitle}
                        </p>
                        <div className="mt-3 flex items-center gap-4 text-xs text-slate-400">
                          <span>{t('{count} stages', { count: pack.stages.length })}</span>
                          <span>{t('{count}-question quiz', { count: pack.quiz.length })}</span>
                        </div>
                      </Link>
                    );
                  })}
                </div>

                <div className="mt-9 grid gap-6 border-t border-[var(--line)] pt-7 sm:grid-cols-3">
                  {FEATURES.map((feature) => (
                    <div key={feature.title} className="flex gap-3">
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-500/10 text-brand-300">
                        <feature.Icon className="h-4 w-4" strokeWidth={1.9} />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-100">{t(feature.title)}</p>
                        <p className="mt-1 text-xs leading-5 text-slate-400">{t(feature.text)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        </div>

        <aside aria-label={t('Learning rhythm')} className="min-w-0 min-[1200px]:sticky min-[1200px]:top-24">
          <section className="rounded-2xl border border-[var(--line)] p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-[18px] font-semibold tracking-tight text-white">
                  {t("This week's rhythm")}
                </h2>
                <p className="mt-1.5 text-sm text-slate-400">{rhythmStat}</p>
              </div>
              <Sparkles className="mt-1 h-4 w-4 shrink-0 text-brand-300" strokeWidth={1.8} />
            </div>

            <ProgressBar
              value={rhythm.percent}
              tone="brand"
              className="mt-4"
              height="h-1.5"
              label={t("This week's rhythm")}
            />

            <div className="mt-5 flex items-start justify-between gap-1.5">
              {rhythm.days.map((day) => (
                <div key={day.key} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                  <span
                    title={t('{date}: {count} steps', {
                      date: day.fullLabel,
                      count: day.count,
                    })}
                    className={cn(
                      'grid h-7 w-7 place-items-center rounded-full text-[11px] font-medium transition',
                      day.count > 0
                        ? 'bg-brand-500/20 text-brand-100'
                        : 'border border-[var(--line)] text-transparent',
                      day.isToday && 'ring-2 ring-brand-300/60',
                    )}
                    aria-label={t('{date}: {count} steps', {
                      date: day.fullLabel,
                      count: day.count,
                    })}
                  >
                    {day.count > 0 ? day.count : '·'}
                  </span>
                  <span
                    className={cn(
                      'text-[11px] leading-none',
                      day.isToday ? 'font-semibold text-brand-200' : 'text-slate-400',
                    )}
                  >
                    {day.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--line-subtle)] pt-4">
              <Link
                to="/profile"
                className="focus-ring rounded-md text-sm font-medium text-brand-200 transition hover:text-white"
              >
                {t('Adjust plan')}
              </Link>
              <Link
                to="/progress"
                className="focus-ring rounded-md text-sm font-medium text-slate-400 transition hover:text-white"
              >
                {t('View calendar')}
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
