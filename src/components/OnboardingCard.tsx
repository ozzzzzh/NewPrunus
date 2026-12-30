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
    <section className="rounded-[20px] border border-[var(--folio-hairline)] bg-[var(--folio-paper)] p-5 shadow-[var(--folio-shadow-1)] sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--folio-hairline)] bg-transparent px-2.5 py-1 text-xs font-medium text-[var(--folio-muted)]">
            <Compass className="h-3.5 w-3.5" />
            {t('Guided tour')}
          </span>
          <h2 className="folio-serif mt-3 text-[19px] font-semibold tracking-tight text-[var(--folio-ink)]">
            {t('New here? Learn the loop in 5 minutes')}
          </h2>
          <p className="mt-2 text-[13px] leading-6 text-[var(--folio-muted)]">
            {t(
              'A guided starter course: generate a course, annotate and ask AI, practice with feedback and plan your day.',
            )}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--folio-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[var(--folio-muted)]" />
              {t('{count} short lessons', { count: lessons.length })}
            </span>
            <span>{t('{minutes} min', { minutes: course.estimatedMinutes })}</span>
            <span>{t('No AI quota needed')}</span>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-stretch">
          <div className="hidden max-w-xs rounded-xl border border-[var(--folio-hairline)] bg-[var(--folio-paper-2)] p-3 text-xs leading-5 text-[var(--folio-muted)] lg:block">
            {lessons.map((lesson, index) => (
              <p key={lesson.id} className="flex items-start gap-2 py-0.5">
                <span className="font-mono text-xs text-[var(--folio-muted)]">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span>{lesson.title}</span>
              </p>
            ))}
          </div>
          <button
            type="button"
            onClick={start}
            className="btn-secondary focus-ring inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-[13px] font-semibold"
          >
            {t('Start the 5-minute tour')}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
