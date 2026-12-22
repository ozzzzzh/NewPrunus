import { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Lightbulb, ListChecks, Loader2, Plus, RotateCcw, X } from 'lucide-react';
import { useAppActions, useAppPreferences } from '../context/AppContext';
import { describeLlmError } from '../engine/llm';
import { cn } from '../lib/utils';
import type { LessonExercise, LessonExerciseState } from '../types';
import { RichText } from './RichText';

const MORE_COUNT = 3;

function normalizeSavedAnswers(
  exercises: LessonExercise[],
  saved: (number | null)[] | undefined,
): (number | null)[] {
  return exercises.map((exercise, index) => {
    const value = saved?.[index];
    return Number.isInteger(value) && Number(value) >= 0 && Number(value) < exercise.options.length
      ? Number(value)
      : null;
  });
}

export function LessonExercises({
  courseId,
  lessonId,
  exercises,
  savedState,
  onGenerateMore,
}: {
  courseId: string;
  lessonId: string;
  exercises: LessonExercise[];
  savedState?: LessonExerciseState;
  onGenerateMore?: () => Promise<void>;
}) {
  const { updateItem } = useAppActions();
  const { language, t } = useAppPreferences();
  const initialAnswers = normalizeSavedAnswers(exercises, savedState?.answers);
  const initialSubmitted =
    Boolean(savedState?.submitted) &&
    initialAnswers.length > 0 &&
    initialAnswers.every((answer) => answer !== null);
  const initialCurrent = Math.min(
    Math.max(0, Math.trunc(Number(savedState?.currentIndex ?? 0)) || 0),
    Math.max(0, exercises.length - 1),
  );
  const [current, setCurrent] = useState(initialCurrent);
  const [answers, setAnswers] = useState<(number | null)[]>(initialAnswers);
  const [submitted, setSubmitted] = useState(initialSubmitted);
  const [moreLoading, setMoreLoading] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const previousLengthRef = useRef(exercises.length);
  const persistedStateRef = useRef(
    JSON.stringify({
      answers: initialAnswers,
      submitted: initialSubmitted,
      currentIndex: initialCurrent,
    }),
  );

  useEffect(() => {
    const state: LessonExerciseState = {
      answers,
      submitted,
      currentIndex: current,
    };
    const serialized = JSON.stringify(state);
    if (serialized === persistedStateRef.current) return;
    persistedStateRef.current = serialized;
    updateItem(courseId, (item) => {
      if (item.type !== 'course') return item;
      let changed = false;
      const modules = item.modules.map((module) => ({
        ...module,
        lessons: module.lessons.map((lesson) => {
          if (lesson.id !== lessonId) return lesson;
          const existing = lesson.exerciseState;
          if (
            existing &&
            existing.submitted === submitted &&
            existing.currentIndex === current &&
            Array.isArray(existing.answers) &&
            existing.answers.length === answers.length &&
            existing.answers.every((value, index) => value === answers[index])
          ) {
            return lesson;
          }
          changed = true;
          return {
            ...lesson,
            exerciseState: { answers: [...answers], submitted, currentIndex: current },
          };
        }),
      }));
      return changed ? { ...item, modules } : item;
    });
  }, [answers, submitted, current, courseId, lessonId, updateItem]);

  useEffect(() => {
    const previousLength = previousLengthRef.current;
    if (exercises.length > previousLength) {
      setAnswers((previous) => [
        ...previous,
        ...Array.from({ length: exercises.length - previousLength }, () => null),
      ]);
      setSubmitted(false);
      setCurrent(previousLength);
    } else if (exercises.length < previousLength) {
      setAnswers((previous) => previous.slice(0, exercises.length));
      setCurrent((value) => Math.min(value, Math.max(0, exercises.length - 1)));
    }
    previousLengthRef.current = exercises.length;
  }, [exercises.length]);

  const total = exercises.length;
  const question = exercises[current];
  const selected = answers[current] ?? null;
  const allAnswered = answers.length === total && answers.every((answer) => answer !== null);
  const isLast = current === total - 1;
  const correct = exercises.reduce(
    (sum, exercise, index) => sum + (answers[index] === exercise.answerIndex ? 1 : 0),
    0,
  );

  if (!question) return null;

  const choose = (optionIndex: number) => {
    setAnswers((previous) => {
      const next = [...previous];
      next[current] = optionIndex;
      return next;
    });
  };

  const reset = () => {
    setAnswers(exercises.map(() => null));
    setSubmitted(false);
    setCurrent(0);
  };

  const generateMore = async () => {
    if (!onGenerateMore || moreLoading) return;
    setMoreLoading(true);
    setMoreError(null);
    try {
      await onGenerateMore();
    } catch (caught) {
      setMoreError(describeLlmError(caught, language));
    } finally {
      setMoreLoading(false);
    }
  };

  const isCorrect = submitted && selected === question.answerIndex;
  const isAnswer = (optionIndex: number) => optionIndex === question.answerIndex;

  return (
    <section className="exercise-feedback rounded-2xl border border-[var(--line)] bg-[var(--surface-faint)] p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <ListChecks className="h-4 w-4 text-amber-300" strokeWidth={1.9} />
            {t('Post-lesson exercises')}
          </h3>
          <p className="mt-1.5 text-xs text-slate-500">
            {t('Question {current} of {total}', { current: current + 1, total })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {submitted ? (
            <span className="rounded-full border border-[var(--line)] bg-[var(--surface-faint)] px-2.5 py-1 text-[11px] font-medium text-slate-300">
              {t('{correct} of {total} correct', { correct, total })}
            </span>
          ) : null}
          {onGenerateMore ? (
            <button
              type="button"
              onClick={() => void generateMore()}
              aria-busy={moreLoading}
              className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-faint)] px-2.5 text-[11px] font-medium text-slate-300 transition hover:bg-[var(--surface-hover)] hover:text-white"
            >
              {moreLoading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Plus className="h-3 w-3" strokeWidth={2.2} />
              )}
              {moreLoading
                ? t('Generating...')
                : t('Generate {count} more', { count: MORE_COUNT })}
            </button>
          ) : null}
          {submitted ? (
            <button
              type="button"
              onClick={reset}
              className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-faint)] px-2.5 text-[11px] font-medium text-slate-300 transition hover:bg-[var(--surface-hover)] hover:text-white"
            >
              <RotateCcw className="h-3 w-3" strokeWidth={1.9} />
              {t('Redo exercises')}
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-3 h-1 overflow-hidden rounded-full bg-[var(--surface-hover)]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400 transition-[width] duration-300"
          style={{ width: `${((current + 1) / total) * 100}%` }}
        />
      </div>

      {moreError ? (
        <p role="alert" className="mt-3 text-xs leading-5 text-amber-200">
          {t('Could not generate more exercises')}: {moreError}
        </p>
      ) : null}

      <div
        key={`${lessonId}-exercise-${current}`}
        className="mt-4 rounded-2xl border border-[var(--line-subtle)] bg-[var(--surface-exercise)] p-4 sm:p-5"
      >
        <div className="flex items-start gap-3">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-[var(--line)] bg-[var(--surface-faint)] text-[11px] font-semibold text-slate-400">
            {current + 1}
          </span>
          <p className="pt-0.5 text-[15px] font-medium leading-7 text-slate-100">
            <RichText text={question.question} />
          </p>
        </div>

        <div className="mt-4 space-y-2.5">
          {question.options.map((option, optionIndex) => {
            const active = selected === optionIndex;
            const correctOption = submitted && isAnswer(optionIndex);
            const wrongOption = submitted && active && !isAnswer(optionIndex);

            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                disabled={submitted}
                onClick={() => choose(optionIndex)}
                className={cn(
                  'focus-ring flex w-full items-start gap-2.5 rounded-xl border px-3 py-3 text-left text-sm leading-6 transition disabled:cursor-default',
                  correctOption
                    ? 'border-emerald-500/45 bg-emerald-500/[0.04] text-slate-200'
                    : wrongOption
                      ? 'border-rose-500/45 bg-rose-500/[0.04] text-slate-200'
                      : active
                        ? 'border-brand-400/60 bg-brand-500/[0.1] text-white'
                        : 'border-[var(--line)] bg-[var(--surface-faint)] text-slate-300 hover:border-[var(--line-strong)] hover:bg-[var(--surface-subtle)]',
                )}
              >
                <span
                  className={cn(
                    'grid h-5 w-5 shrink-0 place-items-center rounded-md border text-[10px] font-semibold transition',
                    correctOption
                      ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200'
                      : wrongOption
                        ? 'border-rose-500/45 bg-rose-500/10 text-rose-200'
                        : active
                          ? 'border-brand-400/60 bg-brand-500/20 text-white'
                          : 'border-[var(--line)] bg-[var(--surface-faint)] text-slate-400',
                  )}
                >
                  {String.fromCharCode(65 + optionIndex)}
                </span>
                <span className="min-w-0 flex-1">
                  <RichText text={option} />
                </span>
                {correctOption ? (
                  <Check
                    aria-hidden="true"
                    className="ml-auto mt-1 h-4 w-4 shrink-0 text-emerald-400"
                    strokeWidth={2.4}
                  />
                ) : wrongOption ? (
                  <X
                    aria-hidden="true"
                    className="ml-auto mt-1 h-4 w-4 shrink-0 text-rose-400"
                    strokeWidth={2.4}
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        {submitted ? (
          <div className="mt-4 rounded-xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] px-3.5 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 text-[11px] font-semibold',
                  isCorrect ? 'text-emerald-300' : 'text-rose-300',
                )}
              >
                {isCorrect ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                ) : (
                  <X className="h-3.5 w-3.5" strokeWidth={2.4} />
                )}
                {isCorrect ? t('Correct') : t('Incorrect')}
              </span>
              {!isCorrect ? (
                <span className="text-[11px] text-slate-500">
                  {t('The correct answer is marked above.')}
                </span>
              ) : null}
            </div>
            <div className="mt-3 border-t border-[var(--line-subtle)] pt-3">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                <Lightbulb className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.9} />
                {t('Explanation')}
              </p>
              <p className="mt-1.5 text-sm leading-6 text-slate-300">
                <RichText text={question.explanation} />
              </p>
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setCurrent((value) => Math.max(0, value - 1))}
          disabled={current === 0}
          className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-3.5 text-xs font-medium text-slate-200 transition hover:bg-[var(--surface-hover)] disabled:cursor-default disabled:opacity-35"
        >
          <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2} />
          {t('Previous')}
        </button>

        {submitted && isLast ? (
          <button
            type="button"
            onClick={reset}
            className="btn-primary focus-ring inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.9} />
            {t('Redo exercises')}
          </button>
        ) : submitted ? (
          <button
            type="button"
            onClick={() => setCurrent((value) => Math.min(total - 1, value + 1))}
            className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-3.5 text-xs font-medium text-slate-200 transition hover:bg-[var(--surface-hover)]"
          >
            {t('Next question')}
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        ) : isLast ? (
          <button
            type="button"
            onClick={() => setSubmitted(true)}
            disabled={!allAnswered}
            className="btn-primary focus-ring inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white disabled:cursor-default disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
            {t('Check answers')}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCurrent((value) => Math.min(total - 1, value + 1))}
            disabled={selected === null}
            className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-3.5 text-xs font-medium text-slate-200 transition hover:bg-[var(--surface-hover)] disabled:cursor-default disabled:opacity-35"
          >
            {t('Next question')}
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        )}
      </div>

      {!submitted && isLast && !allAnswered ? (
        <p className="mt-3 text-right text-[11px] text-slate-500">
          {t('Choose an answer for every question first.')}
        </p>
      ) : null}
    </section>
  );
}
