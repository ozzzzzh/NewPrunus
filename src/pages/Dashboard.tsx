import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react';
import { GeneratorCard } from '../components/GeneratorCard';
import { LearningCard } from '../components/LearningCard';
import { OnboardingCard } from '../components/OnboardingCard';
import { useAppActions, useAppData, useAppPreferences } from '../context/AppContext';
import { CURATED_PACKS } from '../data/packs';
import { getPackDisplay } from '../data/packs/zhMeta';
import {
  cn,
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
  const hasData = supportedData.items.length > 0;

  const sorted = sortByRecent(supportedData.items);
  const inProgress = sorted.filter((item) => !isItemComplete(item));
  const continueItems = (inProgress.length > 0 ? inProgress : sorted).slice(0, 3);
  const greeting = t(greetingFor(now));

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
            {t('Turn a goal into a course or quiz — and keep every next step on track.')}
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

      <div className="animate-fade-up" style={{ animationDelay: '110ms' }}>
        <OnboardingCard />
      </div>

      {hasData ? (
        <div
          className="mt-8 grid animate-fade-up items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
          style={{ animationDelay: '150ms' }}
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

          <aside className="flex flex-col gap-3">
            <Link
              to="/profile"
              className="soft-card group rounded-2xl p-4 transition hover:border-brand-400/30"
            >
              <span className="flex items-center justify-between gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500/10 text-brand-300">
                  <Timer className="h-4 w-4" strokeWidth={1.9} />
                </span>
                <ArrowRight className="h-4 w-4 text-slate-600 transition group-hover:text-brand-300" />
              </span>
              <span className="mt-3 block text-sm font-semibold text-white">
                {t('Plan your learning rhythm')}
              </span>
              <span className="mt-1 block text-xs leading-5 text-slate-400">
                {t('Set how much to study each day and see what to open next.')}
              </span>
            </Link>
            <Link
              to="/progress"
              className="soft-card group rounded-2xl p-4 transition hover:border-brand-400/30"
            >
              <span className="flex items-center justify-between gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500/10 text-brand-300">
                  <CalendarDays className="h-4 w-4" strokeWidth={1.9} />
                </span>
                <ArrowRight className="h-4 w-4 text-slate-600 transition group-hover:text-brand-300" />
              </span>
              <span className="mt-3 block text-sm font-semibold text-white">
                {t('View progress & calendar')}
              </span>
              <span className="mt-1 block text-xs leading-5 text-slate-400">
                {t('Monthly check-ins, weekly rhythm and recent activity live here.')}
              </span>
            </Link>
          </aside>
        </div>
      ) : (
        <>
          <section className="mt-10 animate-fade-up" style={{ animationDelay: '130ms' }}>
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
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

            <div className="mt-6 grid gap-8 border-t border-[var(--line)] pt-6 md:grid-cols-3">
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
