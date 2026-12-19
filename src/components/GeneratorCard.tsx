import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Check, Loader2, Sparkles } from 'lucide-react';
import { useAppActions, useAppPreferences } from '../context/AppContext';
import { generateLocalLearningItem } from '../engine/local';
import {
  describeLlmError,
  generateOutlineWithLlm,
  refreshLlmStatus,
  type LlmStatus,
} from '../engine/llm';
import { cn } from '../lib/utils';
import { TYPE_META } from '../lib/visuals';
import type { LearningBrief, LearningItem, LearningType, UiLanguage } from '../types';

const TYPES: LearningType[] = ['course', 'roadmap', 'guide', 'quiz'];

const BRIEF_OPTIONS = {
  audience: ['General learners', 'Complete beginners', 'Students', 'Working professionals', 'Teachers'],
  goal: [
    'Understand and apply the core ideas',
    'Prepare for an exam',
    'Build a project',
    'Get a quick overview',
    'Teach others',
  ],
  duration: ['2–4 weeks', '1 week', '1–3 months', '3–6 months', '1 semester', 'Self-paced'],
} as const;

const PLACEHOLDERS: Record<UiLanguage, Record<LearningType, string>> = {
  en: {
    course: 'e.g. PostgreSQL performance tuning',
    roadmap: 'e.g. Become a frontend developer',
    guide: 'e.g. What is GEO?',
    quiz: 'e.g. JavaScript fundamentals',
  },
  zh: {
    course: '例如：PostgreSQL 性能调优',
    roadmap: '例如：成为前端开发者',
    guide: '例如：什么是 GEO？',
    quiz: '例如：JavaScript 基础',
  },
};

const SUGGESTIONS: Record<UiLanguage, Record<LearningType, string[]>> = {
  en: {
    course: ['PostgreSQL performance tuning', 'React', 'System Design'],
    roadmap: ['Frontend Development', 'Machine Learning', 'DevOps'],
    guide: ['What is GEO', 'What is AEO', 'Search Intent'],
    quiz: ['Python', 'JavaScript', 'React'],
  },
  zh: {
    course: ['PostgreSQL 性能调优', 'React', '系统设计'],
    roadmap: ['前端开发', '机器学习', 'DevOps'],
    guide: ['什么是 GEO', '什么是 AEO', '搜索意图'],
    quiz: ['Python', 'JavaScript', 'React'],
  },
};

const LOADING_STEPS: Record<LearningType, string[]> = {
  course: ['Reading your goal', 'Shaping modules and lessons', 'Adding practice tasks'],
  roadmap: ['Reading your goal', 'Sequencing stages and milestones', 'Drawing the path'],
  guide: ['Reading your goal', 'Outlining the key ideas', 'Writing practical takeaways'],
  quiz: ['Reading your goal', 'Choosing checks for understanding', 'Writing clear explanations'],
};

const LOCAL_STATUS: LlmStatus = {
  configured: false,
  engine: 'local',
  model: null,
  provider: null,
};

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

function EnginePill({ status, className }: { status: LlmStatus | null; className?: string }) {
  const { t } = useAppPreferences();
  const configured = status?.configured === true;
  const label = !status
    ? t('Checking engine')
    : configured
      ? `LLM · ${status.model ?? t('connected')}`
      : t('Local engine');
  const title = !status
    ? t('Checking whether an external LLM is configured...')
    : configured
      ? t('External LLM enabled via {provider}. Falls back to the local engine if a request fails.', {
          provider: status.provider ?? 'API',
        })
      : t('Built-in local engine. Connect an external model to generate richer content.');

  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1.5 text-[10px] font-medium text-slate-500',
        className,
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          !status
            ? 'bg-slate-500'
            : configured
              ? 'bg-emerald-400'
              : 'bg-brand-400',
        )}
        aria-hidden="true"
      />
      <span className="max-w-[190px] truncate">{label}</span>
    </span>
  );
}

export function GeneratorCard() {
  const { addItem, notify } = useAppActions();
  const { language, t } = useAppPreferences();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const [type, setType] = useState<LearningType>('course');
  const [topic, setTopic] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [usingLlm, setUsingLlm] = useState(false);
  const [phase, setPhase] = useState(0);
  const [llmStatus, setLlmStatus] = useState<LlmStatus | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [brief, setBrief] = useState<LearningBrief>({});

  const typeName = t(TYPE_META[type].label);
  const loadingSteps = usingLlm
    ? [
        t('Asking {model}', { model: llmStatus?.model ?? 'LLM' }),
        t('Shaping the outline'),
        t('Finishing the outline'),
      ]
    : LOADING_STEPS[type].map((step) => t(step));

  // Detect whether the server has an external LLM configured. A transient
  // failure (for example while the dev server restarts) must not pin the whole
  // session to the local engine: retry, and re-check again at submit time.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let retryTimer: number | undefined;

    const check = (attempt: number) => {
      refreshLlmStatus()
        .then((status) => {
          if (active) setLlmStatus(status);
        })
        .catch(() => {
          if (!active) return;
          if (attempt < 2) {
            retryTimer = window.setTimeout(() => check(attempt + 1), 1200);
          } else {
            setLlmStatus(LOCAL_STATUS);
          }
        });
    };
    check(0);

    return () => {
      active = false;
      controller.abort();
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
    };
  }, []);

  const handleTypeTabKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const currentIndex = TYPES.indexOf(type);
    const nextIndex =
      event.key === 'ArrowLeft'
        ? (currentIndex - 1 + TYPES.length) % TYPES.length
        : event.key === 'ArrowRight'
          ? (currentIndex + 1) % TYPES.length
          : event.key === 'Home'
            ? 0
            : TYPES.length - 1;
    const next = TYPES[nextIndex];
    changeType(next);
    window.requestAnimationFrame(() => document.getElementById(`generator-tab-${next}`)?.focus());
  };

  // Abort an in-flight request if the page unmounts.
  useEffect(() => {
    return () => {
      requestRef.current?.abort();
    };
  }, []);

  // Elapsed timer makes long-running outline requests visibly alive.
  useEffect(() => {
    if (!loading || startedAt === null) return;
    setElapsed(Math.floor((Date.now() - startedAt) / 1000));
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [loading, startedAt]);

  const clearConfirmation = () => {
    if (loading) return;
    setConfirming(false);
    setBrief({});
    setError(null);
  };

  const changeType = (next: LearningType) => {
    if (loading || next === type) return;
    setType(next);
    setConfirming(false);
    setBrief({});
    setError(null);
    setPhase(0);
  };

  const applySuggestion = (suggestion: string) => {
    if (loading) return;
    setTopic(suggestion);
    setConfirming(false);
    setBrief({});
    setError(null);
    inputRef.current?.focus();
  };

  const defaultBriefFor = (): LearningBrief => ({
    audience: 'General learners',
    goal: 'Understand and apply the core ideas',
    duration: '2–4 weeks',
  });

  const runGeneration = async (
    value: string,
    status: LlmStatus | null,
    briefToSend?: LearningBrief,
  ) => {
    setConfirming(false);
    setError(null);
    setPhase(0);
    setElapsed(0);
    setStartedAt(Date.now());
    setUsingLlm(status?.configured === true);
    setLoading(true);

    const controller = new AbortController();
    requestRef.current?.abort();
    requestRef.current = controller;

    const useLlm = status?.configured === true;
    let item: LearningItem | null = null;
    let usedLlm = false;
    let fallbackMessage: string | null = null;

    if (useLlm) {
      const interval = window.setInterval(() => {
        setPhase((current) => Math.min(current + 1, 2));
      }, 2200);

      try {
        // Progressive generation: only the outline is requested up front.
        // Lesson bodies, milestones, sections and questions load on demand.
        const result = await generateOutlineWithLlm(
          value,
          type,
          language,
          controller.signal,
          briefToSend,
        );
        if (controller.signal.aborted) return;
        item = result.item;
        usedLlm = true;
      } catch (caught) {
        if (controller.signal.aborted) return;
        fallbackMessage = t('LLM fallback: {reason}. Local engine used.', {
          reason: describeLlmError(caught, language).replace(/[.。]$/, ''),
        });
      } finally {
        window.clearInterval(interval);
      }
    }

    if (!item) {
      if (controller.signal.aborted) return;
      setUsingLlm(false);
      setPhase(0);

      const steps = LOADING_STEPS[type];
      const interval = window.setInterval(() => {
        setPhase((current) => Math.min(current + 1, steps.length - 1));
      }, 450);

      try {
        await wait(1450);
        if (controller.signal.aborted) return;
        item = generateLocalLearningItem(value, type, language);
      } catch (caught) {
        setLoading(false);
        setUsingLlm(false);
        setError(
          caught instanceof Error
            ? t(caught.message)
            : t('Could not generate this path. Try rephrasing your goal.'),
        );
        return;
      } finally {
        window.clearInterval(interval);
      }
    }

    if (controller.signal.aborted) return;
    if (!item) {
      setLoading(false);
      setUsingLlm(false);
      setError(t('Could not generate this path. Try rephrasing your goal.'));
      return;
    }

    requestRef.current = null;
    addItem(item);

    if (fallbackMessage) {
      notify(fallbackMessage);
    } else if (usedLlm) {
      notify(
        t('{type} generated with {model}', {
          type: typeName,
          model: llmStatus?.model ?? t('the external LLM'),
        }),
      );
    } else {
      notify(t('{type} added to your library', { type: typeName }));
    }

    navigate(`/learn/${item.id}`);
  };

  const confirmGeneration = async () => {
    if (loading) return;
    const value = topic.trim();
    if (!value) return;
    requestRef.current?.abort();
    requestRef.current = null;
    const localizedBrief: LearningBrief = {
      audience: brief.audience ? t(brief.audience) : undefined,
      goal: brief.goal ? t(brief.goal) : undefined,
      duration: brief.duration ? t(brief.duration) : undefined,
    };
    await runGeneration(value, llmStatus ?? LOCAL_STATUS, localizedBrief);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;
    if (confirming) {
      await confirmGeneration();
      return;
    }

    const value = topic.trim();
    if (!value) {
      setError(t('Tell us what you want to learn first.'));
      inputRef.current?.focus();
      return;
    }
    if (value.length > 140) {
      setError(t('Keep your goal under 140 characters.'));
      inputRef.current?.focus();
      return;
    }

    setError(null);
    const controller = new AbortController();
    requestRef.current?.abort();
    requestRef.current = controller;

    // Check the engine at the moment of generation. With an external LLM we
    // confirm audience, outcome and time budget before any model call is made.
    let freshStatus: LlmStatus | null = llmStatus;
    try {
      freshStatus = await refreshLlmStatus(true);
      if (controller.signal.aborted) return;
      setLlmStatus(freshStatus);
    } catch {
      if (controller.signal.aborted) return;
      freshStatus = freshStatus ?? LOCAL_STATUS;
    }

    if (freshStatus?.configured) {
      requestRef.current = null;
      setBrief(defaultBriefFor());
      setConfirming(true);
      return;
    }

    await runGeneration(value, freshStatus ?? LOCAL_STATUS);
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="generator-panel overflow-hidden rounded-[28px] p-5 sm:p-7 lg:p-8"
    >
      <div className="relative">
        <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-[28px]">
          {t('What do you want to learn?')}
        </h2>

        <div className="relative mt-5">
          <label htmlFor="learning-goal" className="sr-only">
            {t('Learning goal')}
          </label>
          <input
            id="learning-goal"
            ref={inputRef}
            type="text"
            value={topic}
            onChange={(event) => {
              setTopic(event.target.value);
              if (confirming) {
                setConfirming(false);
                setBrief({});
              }
              if (error) setError(null);
            }}
            disabled={loading}
            maxLength={140}
            placeholder={PLACEHOLDERS[language][type]}
            autoComplete="off"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'generator-error' : undefined}
            className={cn(
              'h-[62px] w-full rounded-2xl border bg-[var(--surface-input)] px-5 text-base text-white outline-none transition placeholder:text-slate-500 disabled:cursor-wait disabled:opacity-70 sm:text-[17px]',
              error
                ? 'border-rose-400/50 focus:border-rose-400 focus:ring-4 focus:ring-rose-500/10'
                : 'border-white/10 focus:border-brand-400/70 focus:ring-4 focus:ring-brand-500/10',
            )}
          />
          {error ? (
            <p
              id="generator-error"
              role="alert"
              className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-300"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {error}
            </p>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div
            role="tablist"
            aria-label={t('What to generate')}
            onKeyDown={handleTypeTabKeyDown}
            className="no-scrollbar grid w-full grid-cols-2 gap-1 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-1 sm:flex sm:w-auto sm:items-center sm:overflow-x-auto"
          >
            {TYPES.map((entry) => {
              const meta = TYPE_META[entry];
              const Icon = meta.Icon;
              const active = type === entry;
              return (
                <button
                  key={entry}
                  id={`generator-tab-${entry}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls="generator-panel"
                  tabIndex={active ? 0 : -1}
                  disabled={loading}
                  onClick={() => changeType(entry)}
                  className={cn(
                    'focus-ring flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-[13px] font-medium transition disabled:opacity-60 sm:px-3.5 sm:py-2.5',
                    active
                      ? 'tab-active shadow-[var(--shadow-tab-active)]'
                      : 'text-slate-300 hover:bg-white/[0.05] hover:text-white',
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={active ? 2.1 : 1.8} />
                  {t(meta.label)}
                </button>
              );
            })}
          </div>

          {!confirming ? (
            <button
              type="submit"
              disabled={loading}
              aria-live="polite"
              className="btn-primary focus-ring relative flex h-12 w-full items-center justify-center gap-2.5 overflow-hidden rounded-xl text-base font-semibold text-white sm:ml-auto sm:w-auto sm:min-w-[200px] sm:px-6 sm:text-[15px]"
            >
              {loading ? (
                <Loader2 className="relative h-5 w-5 animate-spin" />
              ) : (
                <Sparkles className="relative h-5 w-5" strokeWidth={1.9} />
              )}
              <span className="relative">
                {loading ? `${loadingSteps[phase]}…` : t(`Generate ${type}`)}
              </span>
            </button>
          ) : null}
        </div>

        <div
          id="generator-panel"
          role="tabpanel"
          aria-labelledby={`generator-tab-${type}`}
        >
        {confirming ? (
          <div className="mt-5 border-t border-white/[0.08] pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-300">
              {t('Before generating')}
            </p>
            <h3 className="mt-1.5 font-display text-lg font-bold tracking-tight text-white">
              {t('Who is this for, and what should it achieve?')}
            </h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              {t('The model will use this brief and public sources to shape the depth and tone of the path.')}
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  {t('Audience')}
                </span>
                <select
                  value={brief.audience ?? 'General learners'}
                  onChange={(event) =>
                    setBrief((current) => ({ ...current, audience: event.target.value }))
                  }
                  className="h-11 w-full rounded-xl border border-white/10 bg-[var(--surface-input)] px-3 text-sm text-white outline-none transition focus:border-brand-400/70 focus:ring-4 focus:ring-brand-500/10"
                >
                  {BRIEF_OPTIONS.audience.map((option) => (
                    <option key={option} value={option}>
                      {t(option)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  {t('Target outcome')}
                </span>
                <select
                  value={brief.goal ?? 'Understand and apply the core ideas'}
                  onChange={(event) =>
                    setBrief((current) => ({ ...current, goal: event.target.value }))
                  }
                  className="h-11 w-full rounded-xl border border-white/10 bg-[var(--surface-input)] px-3 text-sm text-white outline-none transition focus:border-brand-400/70 focus:ring-4 focus:ring-brand-500/10"
                >
                  {BRIEF_OPTIONS.goal.map((option) => (
                    <option key={option} value={option}>
                      {t(option)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  {t('Time budget')}
                </span>
                <select
                  value={brief.duration ?? '2–4 weeks'}
                  onChange={(event) =>
                    setBrief((current) => ({ ...current, duration: event.target.value }))
                  }
                  className="h-11 w-full rounded-xl border border-white/10 bg-[var(--surface-input)] px-3 text-sm text-white outline-none transition focus:border-brand-400/70 focus:ring-4 focus:ring-brand-500/10"
                >
                  {BRIEF_OPTIONS.duration.map((option) => (
                    <option key={option} value={option}>
                      {t(option)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={clearConfirmation}
                className="focus-ring inline-flex h-10 items-center rounded-xl px-2 text-sm font-medium text-slate-400 transition hover:text-white"
              >
                {t('Back to edit')}
              </button>
              <button
                type="button"
                onClick={() => void confirmGeneration()}
                className="btn-primary focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white"
              >
                <Sparkles className="h-4 w-4" strokeWidth={1.9} />
                {t('Confirm and generate')}
              </button>
            </div>
          </div>
        ) : (
          <>
        {loading ? (
          <div
            className="mt-3 animate-fade-in rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3.5 sm:p-4"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-slate-200">{loadingSteps[phase]}…</span>
              <span className="tabular-nums text-slate-500">{elapsed}s</span>
            </div>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
              <div className="relative h-full w-full overflow-hidden">
                <div className="animate-progress-slide absolute inset-y-0 left-0 w-1/3 rounded-full bg-gradient-to-r from-brand-400 via-brand-300 to-accent-400" />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {loadingSteps.map((step, index) => (
                <div
                  key={step}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] leading-tight transition duration-300',
                    index < phase
                      ? 'border-emerald-400/15 bg-emerald-500/[0.06] text-emerald-200/90'
                      : index === phase
                        ? 'border-brand-400/30 bg-brand-500/10 text-white'
                        : 'border-white/[0.05] bg-white/[0.015] text-slate-500',
                  )}
                >
                  {index < phase ? (
                    <Check className="h-3 w-3 shrink-0" strokeWidth={2.6} />
                  ) : index === phase ? (
                    <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                  ) : (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-600" />
                  )}
                  <span className="truncate">{step}</span>
                </div>
              ))}
            </div>
            {usingLlm ? (
              <p className="mt-2.5 text-[11px] leading-5 text-slate-500">
                {t('Only the outline is generated first. Each lesson, section or question is written when you open it.')}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="mr-1 text-slate-500">{t('Try a topic')}</span>
            {SUGGESTIONS[language][type].map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={loading}
                onClick={() => applySuggestion(suggestion)}
                className="focus-ring rounded-full border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-slate-300 transition hover:border-brand-400/30 hover:bg-brand-500/10 hover:text-white disabled:opacity-60"
              >
                {suggestion}
              </button>
            ))}
            <EnginePill status={llmStatus} className="ml-auto hidden sm:inline-flex" />
          </div>
        )}
          </>
        )}
        </div>
      </div>
    </form>
  );
}
