import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { GeneratorCard } from '../components/GeneratorCard';
import { LearningCard } from '../components/LearningCard';
import { ProgressRing } from '../components/Progress';
import { useAppActions, useAppData, useAppPreferences } from '../context/AppContext';
import { CURATED_PACKS } from '../data/packs';
import { getPackDisplay } from '../data/packs/zhMeta';
import {
  cn,
  formatRelativeTime,
  getActivePaths,
  getMinutesInvested,
  getRecentDaysActivity,
  getStepsCompleted,
  getStreak,
  getTodaySteps,
  greetingFor,
  isItemComplete,
  sortActivity,
  sortByRecent,
} from '../lib/utils';
import { ACTIVITY_META, CATEGORY_META } from '../lib/visuals';
import type { TopicPack } from '../types';

const STARTER_IDS = ['frontend', 'sql', 'search'];

const STARTERS = STARTER_IDS.map((id) => CURATED_PACKS.find((pack) => pack.id === id)).filter(
  (pack): pack is TopicPack => Boolean(pack),
);

const FEATURES = [
  {
    Icon: BookOpen,
    title: 'Four ways to learn',
    text: 'Courses for depth, roadmaps for direction, guides for clarity, quizzes for proof.',
  },
  {
    Icon: Target,
    title: 'Progress that sticks',
    text: 'Every lesson, milestone, read section and quiz score saves automatically.',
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
  const hasData = data.items.length > 0;
  const locale = language === 'zh' ? 'zh-CN' : 'en-US';

  const sorted = sortByRecent(data.items);
  const inProgress = sorted.filter((item) => !isItemComplete(item));
  const continueItems = (inProgress.length > 0 ? inProgress : sorted).slice(0, 3);

  const minutesInvested = getMinutesInvested(data);
  const hoursInvested = (minutesInvested / 60).toFixed(1).replace(/\.0$/, '');
  const stepsCompleted = getStepsCompleted(data);
  const activePaths = getActivePaths(data);
  const streak = getStreak(data.activity, now);

  const days = getRecentDaysActivity(data.activity, 7, now, locale);
  const weekTotal = days.reduce((sum, day) => sum + day.count, 0);
  const maxCount = Math.max(1, ...days.map((day) => day.count));
  const todaySteps = getTodaySteps(data.activity, now);
  const dailyGoal = Math.min(100, Math.round((todaySteps / 3) * 100));
  const recentActivity = sortActivity(data.activity).slice(0, 5);
  const greeting = t(greetingFor(now));

  const statItems = [
    {
      label: t('Active paths'),
      value: String(activePaths),
      Icon: Layers,
      tint: 'bg-brand-500/10 text-brand-300',
    },
    {
      label: t('Steps completed'),
      value: String(stepsCompleted),
      Icon: CheckCircle2,
      tint: 'bg-brand-500/10 text-brand-300',
    },
    {
      label: t('Day streak'),
      value: String(streak),
      Icon: Flame,
      tint: 'bg-brand-500/10 text-brand-300',
    },
    {
      label: t('Hours invested'),
      value: t('{hours}h', { hours: hoursInvested }),
      Icon: Clock,
      tint: 'bg-brand-500/10 text-brand-300',
    },
  ];

  return (
    <div className="mx-auto max-w-[1600px] px-4 pb-24 pt-8 sm:px-6 sm:pt-10 lg:px-8">
      <div className="flex animate-fade-up flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-300/90">
            {t('Your learning space')}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-[38px] sm:leading-tight">
            {t('{greeting}, {name}', { greeting, name: firstName })}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400 sm:text-[15px]">
            {t('Turn a goal into a course, roadmap, guide or quiz — and keep every next step on track.')}
          </p>
        </div>

        {!user ? (
          <button
            type="button"
            onClick={() => openAuth('signup')}
            className="group inline-flex w-fit items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface-faint)] px-3.5 py-2.5 text-xs text-slate-400 transition hover:border-brand-400/30 hover:text-slate-200"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-brand-400" aria-hidden="true" />
            {t('Guest mode')}
            {hasData ? <span>{t('paths saved on this device')}</span> : null}
            <span className="font-medium text-brand-200 group-hover:text-white">
              {t('Save my work')}
            </span>
          </button>
        ) : null}
      </div>

      <div className="mt-6 animate-fade-up" style={{ animationDelay: '70ms' }}>
        <GeneratorCard />
      </div>

      {hasData ? (
        <>
          <div
            className="mt-8 grid animate-fade-up grid-cols-2 gap-y-5 border-y border-[var(--line)] py-5 sm:grid-cols-4"
            style={{ animationDelay: '120ms' }}
          >
            {statItems.map((stat, index) => (
              <div
                key={stat.label}
                className={cn(
                  'flex items-center gap-3',
                  index > 0 && 'sm:border-l sm:border-[var(--line)] sm:pl-6',
                )}
              >
                <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', stat.tint)}>
                  <stat.Icon className="h-4 w-4" strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs font-medium text-slate-500">{stat.label}</span>
                  <p className="mt-0.5 font-display text-2xl font-bold leading-tight tracking-tight text-white">
                    {stat.value}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div
            className="mt-10 grid animate-fade-up items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]"
            style={{ animationDelay: '160ms' }}
          >
            <section className="soft-card rounded-3xl p-5 sm:p-6">
              <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                  {inProgress.length > 0
                    ? t('Pick up where you left off')
                    : t('Your learning paths')}
                </h2>
                <p className="mt-1.5 text-sm text-slate-400">
                  {inProgress.length > 0
                    ? t('Small steps, kept in motion.')
                    : t('Everything in your library, most recent first.')}
                </p>
              </div>
              <Link
                to="/library"
                className="focus-ring hidden items-center gap-1.5 rounded-lg text-sm font-medium text-brand-200 transition hover:text-white sm:inline-flex"
              >
                {t('View library')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-5 border-t border-[var(--line)]">
              {continueItems.map((item) => (
                <LearningCard key={item.id} item={item} />
              ))}
            </div>
          </section>

          <div className="flex flex-col gap-4">
            <section className="soft-card rounded-3xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-500/10 text-brand-300">
                      <TrendingUp className="h-4 w-4" strokeWidth={1.9} />
                    </span>
                    <h3 className="text-lg font-bold tracking-tight text-white">
                      {t('Weekly rhythm')}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-400">
                    {weekTotal > 0
                      ? t(
                          weekTotal === 1
                            ? '1 learning step logged in the last 7 days'
                            : '{count} learning steps logged in the last 7 days',
                          { count: weekTotal },
                        )
                      : t('No steps logged yet — finish a lesson or quiz to start the chart.')}
                  </p>
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] px-3 py-2">
                  <ProgressRing
                    value={dailyGoal}
                    size={44}
                    stroke={4}
                    tone="brand"
                    label={t('{done} of {total} daily steps complete', {
                      done: todaySteps,
                      total: 3,
                    })}
                  >
                    <span className="text-[10px] font-semibold text-white">{todaySteps}/3</span>
                  </ProgressRing>
                  <div>
                    <p className="text-xs font-medium text-slate-200">{t("Today's goal")}</p>
                    <p className="text-[11px] text-slate-500">{t('3 steps a day')}</p>
                  </div>
                </div>
              </div>

              <div
                className="mt-6 flex items-end gap-2 sm:gap-3"
                aria-label={t('Activity over the last seven days')}
              >
                {days.map((day) => {
                  const height =
                    day.count === 0 ? 4 : Math.max(12, Math.round((day.count / maxCount) * 100));
                  return (
                    <div key={day.key} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                      <div className="flex h-[104px] w-full items-end justify-center">
                        <div
                          title={t('{date}: {count} steps', {
                            date: day.fullLabel,
                            count: day.count,
                          })}
                          className={cn(
                            'w-full max-w-[28px] rounded-t-md transition-all duration-700',
                            day.count === 0
                              ? 'bg-[var(--surface-subtle)]'
                              : day.isToday
                                ? 'bg-gradient-to-t from-brand-600 to-brand-300 shadow-[var(--elev-1)]'
                                : 'bg-gradient-to-t from-brand-800 to-brand-400/80',
                          )}
                          style={{ height: `${height}%` }}
                        />
                      </div>
                      <div className="flex flex-col items-center gap-1">
                        <span
                          className={cn(
                            'text-[10px] font-medium leading-none',
                            day.count > 0 ? 'text-slate-400' : 'text-slate-600',
                          )}
                        >
                          {day.count}
                        </span>
                        <span
                          className={cn(
                            'text-[11px] leading-none',
                            day.isToday ? 'font-semibold text-brand-200' : 'text-slate-500',
                          )}
                        >
                          {day.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="soft-card rounded-3xl p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-bold tracking-tight text-white">
                  {t('Recent activity')}
                </h3>
                {streak > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/15 bg-amber-500/[0.07] px-2.5 py-1 text-[11px] font-medium text-amber-200">
                    <Flame className="h-3 w-3" />
                    {t('{count}-day streak', { count: streak })}
                  </span>
                ) : null}
              </div>

              {recentActivity.length > 0 ? (
                <ul className="mt-3 space-y-0.5">
                  {recentActivity.map((event) => {
                    const meta = ACTIVITY_META[event.kind];
                    const Icon = meta.Icon;
                    return (
                      <li key={event.id}>
                        <Link
                          to={`/learn/${event.itemId}`}
                          className="focus-ring -mx-2 flex items-center gap-3 rounded-2xl px-2 py-2.5 transition hover:bg-[var(--surface-faint)]"
                        >
                          <span
                            className={cn(
                              'grid h-8 w-8 shrink-0 place-items-center rounded-xl',
                              meta.bg,
                              meta.text,
                            )}
                          >
                            <Icon className="h-4 w-4" strokeWidth={1.9} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm text-slate-200">
                              {event.label}
                            </span>
                            <span className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                              <span>{t(meta.label)}</span>
                              <span>{formatRelativeTime(event.at, now, language)}</span>
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-[var(--line)] px-4 py-8 text-center">
                  <p className="text-sm text-slate-400">{t('No activity yet.')}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {t('Finish a lesson or a quiz and it will show up here.')}
                  </p>
                </div>
              )}
            </section>
          </div>
          </div>
        </>
      ) : (
        <>
          <section className="mt-10 animate-fade-up" style={{ animationDelay: '130ms' }}>
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                  {t('Not sure where to start?')}
                </h2>
                <p className="mt-1.5 text-sm text-slate-400">
                  {t('Pick a proven path — turn it into a roadmap or a course from Explore.')}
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

            <div className="mt-6 grid gap-8 border-t border-[var(--line)] pt-6 md:grid-cols-3">
              {STARTERS.map((pack) => {
                const meta = CATEGORY_META[pack.category];
                const Icon = meta.Icon;
                const display = getPackDisplay(pack, language);
                const concepts = pack.stages.reduce((sum, stage) => sum + stage.concepts.length, 0);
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
                    <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-500">
                      <span>{t(pack.category)}</span>
                      <span>{t(pack.level)}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-lg font-bold tracking-tight text-white">
                      {display.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-slate-400">
                      {display.subtitle}
                    </p>
                    <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
                      <span>{t('{count} stages', { count: pack.stages.length })}</span>
                      <span>{t('{count} milestones', { count: concepts })}</span>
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
                    <p className="mt-1 text-xs leading-5 text-slate-500">{t(feature.text)}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
