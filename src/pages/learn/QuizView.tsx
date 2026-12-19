import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Lightbulb,
  ListChecks,
  RefreshCw,
  RotateCcw,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import { GenerationProgress } from '../../components/GenerationProgress';
import { ProgressBar, ProgressRing } from '../../components/Progress';
import { RichText } from '../../components/RichText';
import { useAppActions, useAppPreferences } from '../../context/AppContext';
import { describeLlmError, generateQuizQuestionDetail } from '../../engine/llm';
import { dedupeRequest } from '../../lib/requestRegistry';
import { cn } from '../../lib/utils';
import type { QuizItem } from '../../types';

type Phase = 'intro' | 'playing' | 'results';

interface QuizResult {
  score: number;
  correct: number;
  answers: (number | null)[];
}

function scoreMessage(score: number, passed: boolean): string {
  if (passed) return score >= 90 ? 'Outstanding work.' : 'Nice work — you passed.';
  return score >= 50 ? 'Almost there.' : 'Good start — keep going.';
}

const mergedQuizQuestions = new Set<string>();

export function QuizView({ item }: { item: QuizItem }) {
  const { recordQuizAttempt, updateItem } = useAppActions();
  const { language, t } = useAppPreferences();
  const contentLanguage = item.language ?? language;
  const itemRef = useRef(item);
  itemRef.current = item;
  const total = Math.max(item.questionCount ?? 0, item.questions.length) || 5;
  const canLazyLoad = item.packId === 'llm';

  const [phase, setPhase] = useState<Phase>('intro');
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    Array.from({ length: total }, () => null),
  );
  const [result, setResult] = useState<QuizResult | null>(null);
  const [questionError, setQuestionError] = useState<{ index: number; message: string } | null>(
    null,
  );
  const [retryTick, setRetryTick] = useState(0);
  const currentQuestionError =
    questionError && questionError.index === current ? questionError.message : null;

  // Progressive generation: load one question only when the learner reaches it.
  // The request keeps running when the learner pages away, so progress through
  // the quiz is never lost to a cancelled request.
  useEffect(() => {
    if (phase !== 'playing' || canLazyLoad === false) return;
    if (item.questions[current]) return;

    const currentItem = itemRef.current;
    const key = `quiz-question:${currentItem.id}:${current}:${contentLanguage}`;

    dedupeRequest(key, () =>
      generateQuizQuestionDetail(currentItem, current, contentLanguage),
    )
      .then((detail) => {
        if (mergedQuizQuestions.has(key)) return;
        mergedQuizQuestions.add(key);
        updateItem(currentItem.id, (currentItemState) => {
          if (currentItemState.type !== 'quiz') return currentItemState;
          if (currentItemState.questions[current]) return currentItemState;
          const nextQuestions = [...currentItemState.questions];
          nextQuestions[current] = detail;
          return { ...currentItemState, questions: nextQuestions };
        });
      })
      .catch((caught) => {
        setQuestionError({ index: current, message: describeLlmError(caught, language) });
      });
  }, [phase, current, item.questions.length, contentLanguage, retryTick, updateItem, language]);

  const startQuiz = () => {
    setAnswers(Array.from({ length: total }, () => null));
    setCurrent(0);
    setResult(null);
    setQuestionError(null);
    setPhase('playing');
  };

  /* --------------------------------- Intro --------------------------------- */

  if (phase === 'intro') {
    const best = item.progress.bestScore;
    const passedBefore = best !== null && best >= item.passScore;

    return (
      <div className="mx-auto max-w-3xl">
        <div className="soft-card rounded-3xl p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-amber-400/20 bg-gradient-to-br from-amber-500/20 to-orange-500/10 text-amber-200">
              <ListChecks className="h-7 w-7" strokeWidth={1.7} />
            </span>
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-[28px]">
                {t('Ready to check your understanding?')}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {t("Answer {count} questions one at a time. You'll get a score, the correct answer and an explanation for every question.", {
                  count: total,
                })}
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { Icon: ListChecks, label: t('{count} questions', { count: total }) },
              {
                Icon: Clock,
                label: `~${t('{minutes} minutes', { minutes: item.estimatedMinutes })}`,
              },
              { Icon: Target, label: t('{score}% to pass', { score: item.passScore }) },
            ].map((entry) => (
              <div
                key={entry.label}
                className="flex items-center gap-2.5 rounded-2xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] px-3.5 py-3 text-sm text-slate-300"
              >
                <entry.Icon className="h-4 w-4 shrink-0 text-amber-300" strokeWidth={1.8} />
                {entry.label}
              </div>
            ))}
          </div>

          {best !== null ? (
            <div
              className={cn(
                'mt-4 flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3.5 text-sm',
                passedBefore
                  ? 'border-emerald-400/20 bg-emerald-500/[0.06] text-emerald-100'
                  : 'border-amber-400/20 bg-amber-500/[0.06] text-amber-100',
              )}
            >
              {passedBefore ? (
                <Trophy className="h-4 w-4 shrink-0" strokeWidth={1.9} />
              ) : (
                <Target className="h-4 w-4 shrink-0" strokeWidth={1.9} />
              )}
              <span>
                {t('Best score so far:')}{' '}
                <strong className="font-semibold">{best}%</strong>
                <span className="text-slate-400">
                  {' '}
                  {t(item.progress.attempts === 1 ? '1 attempt' : '{count} attempts', {
                    count: item.progress.attempts,
                  })}
                </span>
              </span>
              <span
                className={cn(
                  'ml-auto rounded-full px-2.5 py-1 text-[11px] font-semibold',
                  passedBefore
                    ? 'bg-emerald-500/15 text-emerald-200'
                    : 'bg-amber-500/15 text-amber-200',
                )}
              >
                {passedBefore ? t('Passed') : t('Keep practicing')}
              </span>
            </div>
          ) : null}

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={startQuiz}
              className="btn-primary focus-ring inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white"
            >
              {item.progress.attempts > 0 ? t('Retake quiz') : t('Start quiz')}
              <ArrowRight className="h-4 w-4" strokeWidth={2} />
            </button>
            <Link
              to="/library"
              className="focus-ring inline-flex h-12 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-5 text-sm font-medium text-slate-200 transition hover:bg-[var(--surface-hover)]"
            >
              {t('Back to library')}
            </Link>
          </div>
          {canLazyLoad ? (
            <p className="mt-4 text-center text-xs leading-5 text-slate-500">
              {t('Questions are written one at a time, only when you reach them.')}
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  /* -------------------------------- Playing -------------------------------- */

  if (phase === 'playing') {
    const question = item.questions[current];
    const selected = answers[current];
    const isLast = current === total - 1;
    const position = Math.round(((current + 1) / total) * 100);

    const choose = (optionIndex: number) => {
      setAnswers((previous) => {
        const next = [...previous];
        next[current] = optionIndex;
        return next;
      });
    };

    const submit = () => {
      if (answers.some((answer) => answer === null)) return;
      if (item.questions.length < total) return;
      const correct = item.questions.reduce(
        (sum, entry, index) => sum + (answers[index] === entry.answerIndex ? 1 : 0),
        0,
      );
      const score = total === 0 ? 0 : Math.round((correct / total) * 100);
      setResult({ score, correct, answers: [...answers] });
      setPhase('results');
      recordQuizAttempt(item.id, [...answers], score);
    };

    return (
      <div className="mx-auto max-w-3xl">
        <div className="mb-4 flex items-center justify-between gap-3 text-xs">
          <button
            type="button"
            onClick={() => {
              setQuestionError(null);
              setPhase('intro');
            }}
            className="focus-ring inline-flex items-center gap-1.5 rounded-lg text-slate-400 transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
            {t('Exit quiz')}
          </button>
          <span className="font-medium text-slate-400">
            {t('Question {current} of {total}', { current: current + 1, total })}
          </span>
        </div>
        <ProgressBar
          value={position}
          tone="amber"
          height="h-1.5"
          className="mb-5"
          label={t('Question {current} of {total}', { current: current + 1, total })}
        />

        <div className="soft-card rounded-3xl p-5 sm:p-8">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300/80">
            <ListChecks className="h-3.5 w-3.5" strokeWidth={1.9} />
            {t('Check your understanding')}
          </div>

          {!question ? (
            currentQuestionError ? (
              <div className="mt-5 rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-100">
                  <AlertTriangle className="h-4 w-4" strokeWidth={1.9} />
                  {t('Could not generate this question')}
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-300">{currentQuestionError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setQuestionError(null);
                    setRetryTick((value) => value + 1);
                  }}
                  className="focus-ring mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-subtle)] px-4 text-sm font-medium text-slate-100 transition hover:bg-[var(--surface-hover)]"
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
                  {t('Try again')}
                </button>
              </div>
            ) : (
              <GenerationProgress
                className="mt-5"
                title={t('Writing question {current} of {total}...', {
                  current: current + 1,
                  total,
                })}
                description={t(
                  'The model is generating only this question, with options and an explanation.',
                )}
                tone="amber"
                steps={[
                  t('Reading the lesson outline'),
                  t('Writing the question and options'),
                  t('Explaining the answer'),
                ]}
              />
            )
          ) : (
            <>
              <h2
                id="quiz-question"
                className="mt-3 font-display text-xl font-bold leading-snug tracking-tight text-white sm:text-2xl"
              >
                <RichText text={question.question} />
              </h2>

              <div className="mt-6 space-y-3" role="group" aria-labelledby="quiz-question">
                {question.options.map((option, optionIndex) => {
                  const active = selected === optionIndex;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={active}
                      onClick={() => choose(optionIndex)}
                      className={cn(
                        'focus-ring group flex w-full items-start gap-3 rounded-2xl border p-4 text-left text-sm leading-6 transition sm:p-5',
                        active
                          ? 'border-[var(--line-strong)] bg-[var(--surface-hover)] text-white'
                          : 'border-[var(--line)] bg-[var(--surface-faint)] text-slate-300 hover:border-[var(--line-strong)] hover:bg-[var(--surface-subtle)]',
                      )}
                    >
                      <span
                        className={cn(
                          'grid h-7 w-7 shrink-0 place-items-center rounded-lg border text-xs font-semibold transition',
                          active
                            ? 'theme-inverse border-transparent bg-gradient-to-br from-brand-600 to-brand-400 text-white'
                            : 'border-[var(--line)] bg-[var(--surface-faint)] text-slate-400 group-hover:text-slate-200',
                        )}
                      >
                        {String.fromCharCode(65 + optionIndex)}
                      </span>
                      <span className="pt-0.5">
                        <RichText text={option} />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-7 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setCurrent((value) => Math.max(0, value - 1))}
                  disabled={current === 0}
                  className="focus-ring inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-4 text-sm font-medium text-slate-200 transition hover:bg-[var(--surface-hover)] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={2} />
                  {t('Previous')}
                </button>

                {isLast ? (
                  <button
                    type="button"
                    onClick={submit}
                    disabled={selected === null}
                    className="btn-primary focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t('Submit answers')}
                    <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCurrent((value) => Math.min(total - 1, value + 1))}
                    disabled={selected === null}
                    className="btn-primary focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t('Next question')}
                    <ArrowRight className="h-4 w-4" strokeWidth={2} />
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <p className="mt-3 text-center text-xs leading-5 text-slate-500">
          {t('Choose an answer to continue. Correctness and explanations appear after you submit.')}
        </p>
      </div>
    );
  }

  /* -------------------------------- Results -------------------------------- */

  if (!result) return null;

  const passed = result.score >= item.passScore;
  const incorrect = total - result.correct;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="soft-card animate-fade-up rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">
          <ProgressRing
            value={result.score}
            size={132}
            stroke={10}
            tone={passed ? 'emerald' : 'amber'}
            label={t('Quiz score {score}%', { score: result.score })}
          >
            <div className="text-center">
              <span className="font-display text-[28px] font-bold leading-none text-white">
                {result.score}%
              </span>
              <span className="mt-1 block text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">
                {t('Score')}
              </span>
            </div>
          </ProgressRing>

          <div className="min-w-0 flex-1">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                passed
                  ? 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200'
                  : 'border-amber-400/20 bg-amber-500/10 text-amber-200',
              )}
            >
              {passed ? (
                <Trophy className="h-3.5 w-3.5" strokeWidth={1.9} />
              ) : (
                <Target className="h-3.5 w-3.5" strokeWidth={1.9} />
              )}
              {passed ? t('Passed') : t('Not passed yet')}
            </span>
            <h2
              aria-live="polite"
              className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl"
            >
              {t(scoreMessage(result.score, passed))}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {t('You answered {correct} of {total} correctly. The pass score is {pass}%.', {
                correct: result.correct,
                total,
                pass: item.passScore,
              })}
              {item.progress.bestScore !== null
                ? ` ${t('Best score so far: {score}%.', { score: item.progress.bestScore })}`
                : ''}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 py-1 font-medium text-emerald-200">
                <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                {t('Correct')} {result.correct}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-rose-500/10 px-3 py-1 font-medium text-rose-200">
                <X className="h-3.5 w-3.5" strokeWidth={2.4} />
                {t('Incorrect')} {incorrect}
              </span>
            </div>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={startQuiz}
                className="btn-primary focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white"
              >
                <RotateCcw className="h-4 w-4" strokeWidth={2} />
                {t('Retake quiz')}
              </button>
              <Link
                to="/library"
                className="focus-ring inline-flex h-11 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-4 text-sm font-medium text-slate-200 transition hover:bg-[var(--surface-hover)]"
              >
                {t('Back to library')}
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-7">
        <h3 className="font-display text-lg font-bold tracking-tight text-white">
          {t('Review every question')}
        </h3>
        <p className="mt-1 text-sm text-slate-400">
          {t('The reasoning matters more than the score. Each answer is explained below.')}
        </p>

        <div className="mt-4 space-y-3">
          {item.questions.map((question, index) => {
            const yourAnswer = result.answers[index];
            const isCorrect = yourAnswer === question.answerIndex;
            const yourText =
              yourAnswer === null || yourAnswer === undefined
                ? t('Not answered')
                : `${String.fromCharCode(65 + yourAnswer)}. ${question.options[yourAnswer]}`;

            return (
              <article
                key={question.id}
                className="soft-card relative overflow-hidden rounded-2xl p-5"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute inset-y-0 left-0 w-1',
                    isCorrect ? 'bg-emerald-400/70' : 'bg-rose-400/70',
                  )}
                />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={cn(
                        'grid h-7 w-7 shrink-0 place-items-center rounded-full border',
                        isCorrect
                          ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300'
                          : 'border-rose-400/25 bg-rose-500/10 text-rose-300',
                      )}
                    >
                      {isCorrect ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
                      ) : (
                        <X className="h-3.5 w-3.5" strokeWidth={2.4} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                        {t('Question {number}', { number: index + 1 })}
                      </p>
                      <p className="mt-1 text-sm font-medium leading-6 text-slate-100">
                        <RichText text={question.question} />
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                      isCorrect
                        ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
                        : 'border-rose-400/25 bg-rose-500/10 text-rose-200',
                    )}
                  >
                    {isCorrect ? t('Correct') : t('Incorrect')}
                  </span>
                </div>

                <div className="mt-4 space-y-2.5 pl-10 text-sm leading-6">
                  <div
                    className={cn(
                      'rounded-xl border px-3.5 py-2.5',
                      isCorrect
                        ? 'border-emerald-400/20 bg-emerald-500/[0.05]'
                        : 'border-rose-400/20 bg-rose-500/[0.05]',
                    )}
                  >
                    <span
                      className={cn(
                        'block text-[10px] font-semibold uppercase tracking-[0.16em]',
                        isCorrect ? 'text-emerald-300/80' : 'text-rose-300/80',
                      )}
                    >
                      {t('Your answer')}
                    </span>
                    <span
                      className={cn(
                        'mt-0.5 block',
                        isCorrect ? 'text-emerald-100' : 'text-rose-100',
                      )}
                    >
                      <RichText text={yourText} />
                    </span>
                  </div>
                  {!isCorrect ? (
                    <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.05] px-3.5 py-2.5">
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-300/80">
                        {t('Correct answer')}
                      </span>
                      <span className="mt-0.5 block text-emerald-100">
                        {String.fromCharCode(65 + question.answerIndex)}.{' '}
                        <RichText text={question.options[question.answerIndex]} />
                      </span>
                    </div>
                  ) : null}
                </div>

                <div
                  className={cn(
                    'mt-4 rounded-xl border px-3.5 py-3',
                    isCorrect
                      ? 'border-[var(--line-subtle)] bg-[var(--surface-faint)]'
                      : 'border-amber-400/20 bg-amber-500/[0.05]',
                  )}
                >
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                    <Lightbulb className="h-3.5 w-3.5 text-amber-300" strokeWidth={1.9} />
                    {t('Explanation')}
                  </div>
                  <p className="mt-1.5 text-sm leading-6 text-slate-300">
                    <RichText text={question.explanation} />
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
