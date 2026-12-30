import { useMemo } from 'react';
import { ArrowRight, Compass, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppActions, useAppData, useAppPreferences } from '../context/AppContext';
import { ONBOARDING_COURSE_ID, buildOnboardingCourse } from '../data/onboarding';

export function OnboardingCard() {
  const { data } = useAppData();
  const { addItem, notify } = useAppActions();
  const { language, t } = useAppPreferences();
  const navigate = useNavigate();
  const course = useMemo(() => buildOnboardingCourse(language), [language]);

  if (data.items.some((item) => item.id === ONBOARDING_COURSE_ID)) return null;

  const start = () => {
    addItem(course);
    notify(t('Welcome — your guided tour is ready'));
    navigate(`/learn/${course.id}`);
  };

  const lessons = course.modules.flatMap((module) => module.lessons);

  return (
    <section className="relative mt-6 overflow-hidden rounded-[var(--radius-panel)] border border-brand-400/25 bg-[linear-gradient(135deg,rgba(126,163,117,0.16),rgba(36,38,31,0.5)_58%,rgba(34,211,238,0.07))] p-5 shadow-[var(--elev-2)] sm:p-6">
      <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-brand-400/10 blur-3xl" />
      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/25 bg-brand-500/10 px-2.5 py-1 text-[11px] font-medium text-brand-200">
            <Compass className="h-3.5 w-3.5" />
            {t('Guided tour')}
          </span>
          <h2 className="mt-3 font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
            {t('New here? Learn the loop in 5 minutes')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            {t(
              'A guided starter course: generate a course, annotate and ask AI, practice with feedback and plan your day.',
            )}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-brand-300" />
              {t('{count} short lessons', { count: lessons.length })}
            </span>
            <span>{t('{minutes} min', { minutes: course.estimatedMinutes })}</span>
            <span>{t('No AI quota needed')}</span>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-stretch">
          <div className="hidden max-w-xs rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] p-3 text-xs leading-5 text-slate-400 lg:block">
            {lessons.map((lesson, index) => (
              <p key={lesson.id} className="flex items-start gap-2 py-0.5">
                <span className="font-mono text-[10px] text-brand-300">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span>{lesson.title}</span>
              </p>
            ))}
          </div>
          <button
            type="button"
            onClick={start}
            className="btn-primary focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white"
          >
            {t('Start the 5-minute tour')}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
