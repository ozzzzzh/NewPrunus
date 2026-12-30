import { Check } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';
import { cn } from '../lib/utils';
import type { CourseItem } from '../types';

export function CourseOutline({
  item,
  doneSet,
  selectedLessonId,
  onSelect,
}: {
  item: CourseItem;
  doneSet: Set<string>;
  selectedLessonId: string | null;
  onSelect: (lessonId: string) => void;
}) {
  const { t } = useAppPreferences();
  const allLessons = item.modules.flatMap((module) => module.lessons);

  return (
    <nav aria-label={t('Course outline')} className="space-y-4">
      {item.modules.map((module, moduleIndex) => {
        const moduleDone = module.lessons.filter((lesson) => doneSet.has(lesson.id)).length;

        return (
          <section key={module.id}>
            <div className="flex items-baseline justify-between gap-2 px-2">
              <div className="min-w-0">
                <span className="mr-2 font-mono text-[10px] tracking-wider text-slate-600">
                  {String(moduleIndex + 1).padStart(2, '0')}
                </span>
                <span className="text-[11px] font-semibold leading-4 text-slate-400">
                  {module.title}
                </span>
              </div>
              <span className="shrink-0 text-[10px] tabular-nums text-slate-600">
                {moduleDone}/{module.lessons.length}
              </span>
            </div>

            <div className="mt-1.5 space-y-0.5">
              {module.lessons.map((lesson) => {
                const lessonNumber = allLessons.findIndex((entry) => entry.id === lesson.id) + 1;
                const active = selectedLessonId === lesson.id;
                const done = doneSet.has(lesson.id);

                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => onSelect(lesson.id)}
                    aria-current={active ? 'step' : undefined}
                    className={cn(
                      'focus-ring relative flex w-full items-start gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left transition',
                      active
                        ? 'bg-[var(--active-bg)] text-[var(--active-fg)] shadow-[var(--elev-1)] before:absolute before:bottom-2 before:left-0 before:top-2 before:w-0.5 before:rounded-full before:bg-brand-500 before:content-[""]'
                        : 'text-slate-400 hover:bg-[var(--surface-subtle)] hover:text-white',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-[3px] grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full border text-[8px] transition',
                        done
                          ? active
                            ? 'border-[var(--active-fg)]/50 text-[var(--active-fg)]'
                            : 'border-slate-500 bg-[var(--surface-hover)] text-slate-300'

                          : active
                            ? 'border-[var(--active-fg)]/45'
                            : 'border-slate-700',
                      )}
                    >
                      {done ? <Check className="h-2 w-2" strokeWidth={3} /> : null}
                    </span>
                    <span className="min-w-0 flex-1 text-[12px] font-medium leading-5">
                      <span
                        className={cn(
                          'mr-1.5 tabular-nums',
                          active ? 'text-[var(--active-muted)]' : 'text-slate-600',
                        )}
                      >
                        {String(lessonNumber).padStart(2, '0')}
                      </span>
                      {lesson.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </nav>
  );
}
