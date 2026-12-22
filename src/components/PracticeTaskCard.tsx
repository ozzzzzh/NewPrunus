import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Lightbulb,
  ListChecks,
  Loader2,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { useAppActions, useAppData, useAppPreferences } from '../context/AppContext';
import {
  LlmClientError,
  getCachedLlmStatus,
  refreshLlmStatus,
  reviewPracticeWithLlm,
} from '../engine/llm';
import { cn } from '../lib/utils';
import type {
  CourseLesson,
  PracticeReview,
  PracticeSubmission,
  PracticeTask,
  UiLanguage,
} from '../types';
import { MarkdownBlocks } from './MarkdownBlocks';
import { RichText } from './RichText';

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'you', 'are', 'was',
  'were', 'will', 'have', 'has', 'had', 'not', 'but', 'can', 'use', 'using', 'should', 'must',
  'then', 'when', 'where', 'what', 'how', 'why', 'each', 'every', 'also', 'make', 'write',
  'create', 'include', 'need', 'needs', 'about', 'their', 'there', 'than', 'they', 'them',
]);

function normalizeText(value: string) {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

function isCjkLanguage(language: UiLanguage) {
  return language === 'zh';
}

function answerLength(answer: string, language: UiLanguage) {
  if (isCjkLanguage(language)) {
    return answer.replace(/\s+/g, '').length;
  }
  return answer.split(/\s+/).filter(Boolean).length;
}

function extractTerms(text: string, language: UiLanguage): string[] {
  const normalized = normalizeText(text);
  if (isCjkLanguage(language)) {
    const compact = normalized.replace(/[^\u4e00-\u9fff]/g, '');
    const terms = new Set<string>();
    for (let index = 0; index < compact.length - 1; index += 1) {
      terms.add(compact.slice(index, index + 2));
    }
    return [...terms];
  }
  return [
    ...new Set(
      normalized
        .replace(/[^a-z0-9+#._-]/g, ' ')
        .split(/\s+/)
        .filter((word) => word.length >= 4 && !STOPWORDS.has(word)),
    ),
  ];
}

function criterionCovered(criterion: string, answer: string, language: UiLanguage) {
  const terms = extractTerms(criterion, language);
  if (terms.length === 0) return false;
  const normalizedAnswer = normalizeText(answer);
  const matches = terms.filter((term) => normalizedAnswer.includes(term)).length;
  const threshold = isCjkLanguage(language)
    ? Math.max(1, Math.ceil(terms.length * 0.22))
    : Math.max(1, Math.ceil(terms.length * 0.3));
  return matches >= threshold;
}

export function evaluatePracticeLocally(
  lesson: CourseLesson,
  answer: string,
  language: UiLanguage,
): PracticeReview {
  const task = lesson.practiceTask;
  const zh = isCjkLanguage(language);
  const criteria =
    task?.successCriteria?.length
      ? task.successCriteria
      : [task?.goal, ...(task?.steps ?? []), ...(lesson.keyPoints ?? [])]
          .filter((entry): entry is string => Boolean(entry && entry.trim()))
          .slice(0, 4);
  const covered = criteria.filter((criterion) => criterionCovered(criterion, answer, language));
  const missing = criteria.filter((criterion) => !covered.includes(criterion));
  const length = answerLength(answer, language);
  const lengthScore = zh
    ? Math.min(45, Math.round(length / 4))
    : Math.min(45, Math.round(length * 0.6));
  const coverageScore = criteria.length > 0 ? Math.round((covered.length / criteria.length) * 45) : 20;
  const taskTerms = extractTerms(
    [task?.goal, task?.steps?.join(' '), lesson.keyPoints?.join(' ')].filter(Boolean).join(' '),
    language,
  );
  const normalizedAnswer = normalizeText(answer);
  const concreteMatches = taskTerms.filter((term) => normalizedAnswer.includes(term)).length;
  const concreteScore = Math.min(10, concreteMatches > 0 ? 5 + Math.floor(concreteMatches / 2) : 0);
  const rawScore = lengthScore + coverageScore + concreteScore;
  const score = Math.min(95, Math.max(10, rawScore));
  const verdict: PracticeReview['verdict'] =
    score >= 75 ? 'correct' : score >= 45 ? 'partial' : 'incorrect';

  const strengths: string[] = [];
  const improvements: string[] = [];
  if (covered.length > 0) {
    strengths.push(
      zh
        ? `回答覆盖了 ${covered.length}/${criteria.length} 个任务检查点。`
        : `You addressed ${covered.length} of ${criteria.length} task checks.`,
    );
  }
  if (length >= (zh ? 80 : 35)) {
    strengths.push(zh ? '回答有足够的细节，能看出你的思考过程。' : 'Your answer has enough detail to follow your reasoning.');
  }
  if (concreteMatches > 0) {
    strengths.push(zh ? '你使用了与本课任务相关的具体概念。' : 'You used concrete lesson concepts in your answer.');
  }
  if (missing.length > 0) {
    const example = missing[0].length > 100 ? `${missing[0].slice(0, 100)}…` : missing[0];
    improvements.push(
      zh
        ? `对照任务标准补充：${example}`
        : `Add evidence for this check: ${example}`,
    );
  }
  if (length < (zh ? 80 : 35)) {
    improvements.push(
      zh ? '再补充具体步骤、输入输出或一个边界情况。' : 'Add concrete steps, inputs/outputs or one edge case.',
    );
  }
  if (strengths.length === 0) {
    strengths.push(
      zh ? '你已经完成了第一次尝试，这是很好的开始。' : 'You made a first attempt — that is a good start.',
    );
  }

  const feedback = zh
    ? verdict === 'correct'
      ? '做得不错：你的回答覆盖了任务的主要目标，并给出了可验证的思路。保持这个节奏。'
      : verdict === 'partial'
        ? '方向是对的，但还缺少一些关键细节。对照建议补充后再提交一次。'
        : '目前还没有完成任务的检查标准。先回看目标和步骤，补上具体做法后再试。'
    : verdict === 'correct'
      ? 'Nice work — your answer covers the main goal and gives a verifiable approach. Keep it up.'
      : verdict === 'partial'
        ? 'You are on the right track, but some key details are missing. Address the suggestions and try again.'
        : 'This does not yet meet the task checks. Review the goal and steps, add the missing details, then try again.';

  return {
    verdict,
    score,
    feedback,
    strengths,
    ...(improvements.length > 0 ? { improvements } : {}),
  };
}

function verdictMeta(verdict: PracticeReview['verdict']) {
  if (verdict === 'correct') {
    return {
      icon: CheckCircle2,
      badgeKey: 'Correct',
      tone: 'border-emerald-400/30 bg-emerald-500/10',
      text: 'text-emerald-200',
      badge: 'bg-emerald-500/15 text-emerald-200',
    };
  }
  if (verdict === 'partial') {
    return {
      icon: AlertCircle,
      badgeKey: 'Partial',
      tone: 'border-amber-400/30 bg-amber-500/10',
      text: 'text-amber-100',
      badge: 'bg-amber-500/15 text-amber-200',
    };
  }
  return {
    icon: XCircle,
    badgeKey: 'Needs work',
    tone: 'border-rose-400/30 bg-rose-500/10',
    text: 'text-rose-100',
    badge: 'bg-rose-500/15 text-rose-200',
  };
}

export function PracticeTaskCard({ courseId, lesson }: { courseId: string; lesson: CourseLesson }) {
  const { updateItem, refreshAccount } = useAppActions();
  const { user } = useAppData();
  const { language, t } = useAppPreferences();
  const [draft, setDraft] = useState(lesson.practiceSubmission?.answer ?? '');
  const [submission, setSubmission] = useState<PracticeSubmission | null>(
    lesson.practiceSubmission ?? null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [fallbackNote, setFallbackNote] = useState<string | null>(null);

  useEffect(() => {
    setDraft(lesson.practiceSubmission?.answer ?? '');
    setSubmission(lesson.practiceSubmission ?? null);
    setFallbackNote(null);
    setSubmitting(false);
  }, [lesson.id]);

  const task: PracticeTask | undefined = lesson.practiceTask;
  const meta = submission ? verdictMeta(submission.verdict) : null;
  const VerdictIcon = meta?.icon;

  const submit = async () => {
    const answer = draft.trim();
    if (!answer || submitting) return;
    setSubmitting(true);
    setFallbackNote(null);
    let review: PracticeReview | null = null;
    let examiner: 'ai' | 'local' = 'local';

    if (user) {
      try {
        const status = getCachedLlmStatus() ?? (await refreshLlmStatus());
        if (status?.configured) {
          const result = await reviewPracticeWithLlm({
            topic: lesson.title,
            itemTitle: lesson.title,
            language,
            lessonTitle: lesson.title,
            lessonSummary: lesson.summary,
            keyPoints: lesson.keyPoints,
            practice: lesson.practice,
            ...(task ? { practiceTask: task } : {}),
            answer,
          });
          review = result.review;
          examiner = 'ai';
          void refreshAccount();
        }
      } catch (caught) {
        if (caught instanceof LlmClientError && caught.code === 'cancelled') {
          setSubmitting(false);
          return;
        }
        setFallbackNote(t('AI review unavailable; showing a local check instead.'));
      }
    }

    if (!review) {
      review = evaluatePracticeLocally(lesson, answer, language);
    }

    const next: PracticeSubmission = {
      ...review,
      answer,
      submittedAt: new Date().toISOString(),
      examiner,
    };
    setSubmission(next);
    setSubmitting(false);
    updateItem(courseId, (current) => {
      if (current.type !== 'course') return current;
      return {
        ...current,
        modules: current.modules.map((module) => ({
          ...module,
          lessons: module.lessons.map((entry) =>
            entry.id === lesson.id ? { ...entry, practiceSubmission: next } : entry,
          ),
        })),
      };
    });
  };

  const sectionClass = useMemo(
    () =>
      'mt-8 rounded-2xl border border-brand-400/20 bg-[linear-gradient(145deg,rgba(126,163,117,0.10),rgba(36,38,31,0.02))] p-4 shadow-[var(--elev-1)] sm:p-6',
    [],
  );

  return (
    <section
      data-source-kind="practice"
      data-source-section={0}
      data-source-index="0"
      className={sectionClass}
    >
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-brand-400/25 bg-brand-500/10 text-brand-200">
          <Target className="h-4 w-4" strokeWidth={1.9} />
        </span>
        <div className="min-w-0">
          {task ? (
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-300">
              {t('Practice task')}
            </p>
          ) : null}
          <h3
            className={cn(
              'font-display text-lg font-semibold leading-6 text-white sm:text-xl',
              task && 'mt-1',
            )}
          >
            <RichText text={task?.title || t('Practice task')} />
          </h3>
        </div>
      </div>

      {task ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] p-3.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {t('Goal')}
            </h4>
            <p className="mt-1.5 text-sm leading-6 text-slate-200">
              <RichText text={task.goal} />
            </p>
          </div>

          {task.steps.length > 0 ? (
            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <ListChecks className="h-4 w-4 text-brand-300" strokeWidth={1.9} />
                {t('Steps')}
              </h4>
              <ol className="mt-2.5 space-y-2">
                {task.steps.map((step, index) => (
                  <li
                    key={`${lesson.id}-step-${index}`}
                    className="flex items-start gap-3 rounded-xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] px-3 py-2.5"
                  >
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-500/15 text-[11px] font-semibold text-brand-200">
                      {index + 1}
                    </span>
                    <span className="min-w-0 text-sm leading-6 text-slate-300">
                      <RichText text={step} />
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}

          {task.example ? (
            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Lightbulb className="h-4 w-4 text-amber-300" strokeWidth={1.9} />
                {t('Example')}
              </h4>
              <div className="mt-2.5 rounded-xl border border-[var(--line-subtle)] bg-[var(--surface-code)] px-3.5 py-3 text-[13px] leading-6 text-slate-300">
                <MarkdownBlocks text={task.example} tone="compact" />
              </div>
            </div>
          ) : null}

          {task.successCriteria?.length ? (
            <div>
              <h4 className="text-xs font-semibold text-slate-200">{t('Success criteria')}</h4>
              <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {task.successCriteria.map((criterion, index) => (
                  <li
                    key={`${lesson.id}-criterion-${index}`}
                    className="flex items-start gap-2 text-[13px] leading-5 text-slate-300"
                  >
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-300" strokeWidth={2} />
                    <span className="min-w-0">
                      <RichText text={criterion} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-300">
          <RichText text={lesson.practice} />
        </p>
      )}

      <div className="mt-5 border-t border-brand-400/15 pt-4">
        <label
          htmlFor={`practice-answer-${lesson.id}`}
          className="block text-xs font-semibold text-slate-200"
        >
          {t('Your answer')}
        </label>
        <textarea
          id={`practice-answer-${lesson.id}`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          rows={5}
          placeholder={t('Write your steps, code, or explanation here…')}
          className="mt-2 w-full resize-y rounded-xl border border-[var(--line)] bg-[var(--surface-input)] px-3.5 py-3 text-sm leading-6 text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-brand-400/60 focus:ring-2 focus:ring-brand-500/10"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={submit}
            aria-busy={submitting}
            aria-disabled={submitting || draft.trim().length === 0}
            className={cn(
              'btn-primary focus-ring inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white',
              (submitting || draft.trim().length === 0) && 'opacity-70',
            )}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {submitting
              ? t('Checking…')
              : submission
                ? t('Check again')
                : t('Check my answer')}
          </button>
          <span className="text-[11px] leading-5 text-slate-500">
            {t('Your answer is saved with your course.')}
          </span>
        </div>
        {fallbackNote ? (
          <p className="mt-2 text-xs leading-5 text-amber-300">{fallbackNote}</p>
        ) : null}
      </div>

      {submission && meta && VerdictIcon ? (
        <div
          role="status"
          className={cn('mt-4 rounded-xl border p-4', meta.tone)}
        >
          <div className="flex flex-wrap items-center gap-2">
            <VerdictIcon className={cn('h-5 w-5', meta.text)} strokeWidth={2} />
            <span className={cn('text-sm font-semibold', meta.text)}>
              {t(meta.badgeKey)}
            </span>
            <span
              className={cn(
                'ml-auto rounded-full px-2.5 py-1 text-xs font-semibold',
                meta.badge,
              )}
            >
              {submission.score} / 100
            </span>
          </div>
          {submission.verdict === 'correct' ? (
            <p className={cn('mt-2 text-sm font-medium leading-6', meta.text)}>
              {t('Nice work — this meets the goal.')}
            </p>
          ) : null}
          <p className="mt-2 text-sm leading-6 text-slate-200">
            <RichText text={submission.feedback} />
          </p>

          {submission.strengths?.length ? (
            <div className="mt-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                {t('Strengths')}
              </p>
              <ul className="mt-1.5 space-y-1">
                {submission.strengths.map((entry) => (
                  <li key={entry} className="flex items-start gap-2 text-xs leading-5 text-slate-300">
                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-300" strokeWidth={2} />
                    <span>
                      <RichText text={entry} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {submission.improvements?.length ? (
            <div className="mt-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                {t('To improve')}
              </p>
              <ul className="mt-1.5 space-y-1">
                {submission.improvements.map((entry) => (
                  <li key={entry} className="flex items-start gap-2 text-xs leading-5 text-slate-300">
                    <AlertCircle className="mt-0.5 h-3 w-3 shrink-0 text-amber-300" strokeWidth={2} />
                    <span>
                      <RichText text={entry} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="mt-3 text-[10px] text-slate-500">
            {submission.examiner === 'ai' ? t('Reviewed by AI') : t('Local check')}
          </p>
        </div>
      ) : null}
    </section>
  );
}
