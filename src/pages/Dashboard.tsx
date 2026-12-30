import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronUp,
  Sparkles,
  Target,
} from 'lucide-react';
import { ContinueLearningCard } from '../components/ContinueLearningCard';
import { FolioStack } from '../components/FolioStack';
import { GeneratorCard } from '../components/GeneratorCard';
import { OnboardingCard } from '../components/OnboardingCard';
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
  const otherInProgress = primaryItem ? startedItems.slice(1) : startedItems;
  const notStartedItems = sorted.filter(
    (item) => !isItemComplete(item) && getItemProgress(item) === 0,
  );
  const groups = [
    { key: 'in-progress', label: t('In progress'), items: otherInProgress },
    { key: 'not-started', label: t('Not started'), items: notStartedItems },
  ].filter((group) => group.items.length > 0);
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
  return (
    <div className="dashboard-folio mx-auto max-w-[1200px] px-4 pb-24 pt-7 sm:px-6 sm:pt-8 lg:px-8">
      <div className="grid items-start gap-x-8 gap-y-7 min-[1200px]:grid-cols-[minmax(0,1fr)_292px]">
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
                <span className="h-1.5 w-1.5 rounded-full bg-slate-400" aria-hidden="true" />
                {t('Guest mode')}
                {hasData ? <span>· {t('paths saved on this device')}</span> : null}
                <span className="font-medium text-slate-300 group-hover:text-white">
                  · {t('Save my work')}
                </span>
              </button>
            ) : null}
          </div>

          <div className="mt-6 space-y-6">
            {primaryItem ? (
              <>
                <ContinueLearningCard item={primaryItem} />

                {generatorOpen ? (
                  <div>
                    <div className="folio-new-slip">
                      <button
                        type="button"
                        aria-expanded="true"
                        onClick={() => setGeneratorOpen(false)}
                        className="focus-ring flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1 text-left text-sm font-medium text-[var(--folio-ink)] transition-colors hover:text-[var(--folio-moss-deep)]"
                      >
                        <span className="folio-plus-stamp" aria-hidden="true">
                          +
                        </span>
                        {t('Learn something new')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setGeneratorOpen(false)}
                        className="folio-paper-btn folio-paper-btn--small focus-ring"
                      >
                        {t('Collapse')}
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="mt-4">
                      <GeneratorCard emphasis="secondary" />
                    </div>
                  </div>
                ) : (
                  <div className="folio-new-slip">
                    <button
                      type="button"
                      aria-expanded="false"
                      onClick={() => setGeneratorOpen(true)}
                      className="focus-ring flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1 text-left text-sm font-medium text-[var(--folio-ink)] transition-colors hover:text-[var(--folio-moss-deep)]"
                    >
                      <span className="folio-plus-stamp" aria-hidden="true">
                        +
                      </span>
                      {t('Learn something new')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setGeneratorOpen(true)}
                      className="folio-paper-btn folio-paper-btn--small focus-ring"
                    >
                      {t('New plan')}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <GeneratorCard emphasis="primary" />
            )}
          </div>
        </div>

        <aside aria-label={t('Learning rhythm')} className="min-w-0">
          <section className="folio-ticket">
            <h2 className="folio-serif text-[18px] font-semibold tracking-tight text-[var(--folio-ink)]">
              {t('Last 7 days')}
            </h2>
            <p className="mt-1.5 text-[13px] text-[var(--folio-muted)]">{rhythmStat}</p>

            <div className="mt-5 flex items-start justify-between gap-1.5">
              {rhythm.days.map((day) => {
                const todayActive = day.isToday && day.count > 0;
                const dayLabel = t('{date}: {count} steps', {
                  date: day.fullLabel,
                  count: day.count,
                });
                return (
                  <div key={day.key} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                    <span
                      className={cn(
                        'grid h-8 w-8 place-items-center rounded-full',
                        day.isToday && 'border border-[var(--folio-moss)] p-[3px]',
                      )}
                    >
                      <span
                        title={dayLabel}
                        aria-label={dayLabel}
                        className="folio-punched grid h-full w-full place-items-center rounded-full border border-[var(--folio-hairline)]"
                      >
                        {day.count > 0 ? (
                          <Check
                            className={cn(
                              'h-3.5 w-3.5',
                              todayActive
                                ? 'text-[var(--folio-moss)]'
                                : 'text-[var(--folio-muted)]',
                            )}
                            strokeWidth={2.4}
                          />
                        ) : (
                          <span className="h-1.5 w-1.5 rounded-full bg-[var(--folio-line-strong)]" />
                        )}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'text-xs leading-none',
                        day.isToday
                          ? 'font-semibold text-[var(--folio-ink)]'
                          : 'text-[var(--folio-muted)]',
                      )}
                    >
                      {day.isToday ? t('Today') : day.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="folio-ticket-divider flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link to="/profile" className="folio-text-action focus-ring">
                {t('Adjust plan')}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link to="/progress" className="folio-text-action focus-ring">
                {t('View calendar')}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </section>
        </aside>
      </div>

      {hasData && groups.length > 0 ? (
        <section className="mt-12" aria-labelledby="other-courses-heading">
          <div className="flex items-center justify-between gap-4">
            <h2
              id="other-courses-heading"
              className="folio-serif text-[20px] font-semibold tracking-tight text-[var(--folio-ink)]"
            >
              {t('Other courses')}
            </h2>
            <Link to="/library" className="folio-paper-btn focus-ring">
              {t('View library')}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid items-start gap-x-7 gap-y-10 md:grid-cols-2">
            {groups.map((group) => (
              <section key={group.key} aria-label={group.label}>
                <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
                  <h3 className="text-[13px] font-medium tracking-[0.02em] text-[var(--folio-muted)]">
                    {group.label}
                  </h3>
                  {group.items.length > 3 ? (
                    <Link to="/library" className="folio-text-action focus-ring">
                      {t('View library')}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>
                <FolioStack label={group.label} items={group.items} />
              </section>
            ))}
          </div>
        </section>
      ) : null}

      <div className={hasData ? 'mt-9' : 'mt-7'}>
        <OnboardingCard />
      </div>

      {!hasData ? (
        <section className="mt-8 animate-fade-up" style={{ animationDelay: '130ms' }}>
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-[19px] font-semibold tracking-tight text-white">
                {t('Not sure where to start?')}
              </h2>
              <p className="mt-1.5 text-sm text-slate-300">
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
                  <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-slate-300">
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
  );
}
