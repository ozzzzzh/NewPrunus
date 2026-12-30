import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Check, ChevronDown, Loader2, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useAppActions, useAppPreferences } from '../context/AppContext';
import { generateLocalLearningItem } from '../engine/local';
import { GenerationProgress } from './GenerationProgress';
import {
  LlmClientError,
  describeLlmError,
  generateContractsWithLlm,
  generateOutlineWithLlm,
  isAccountGateLlmError,
  refreshLlmStatus,
  type LlmStatus,
} from '../engine/llm';
import { buildLocalContracts } from '../engine/localContract';
import { cn } from '../lib/utils';
import { TYPE_META } from '../lib/visuals';
import { toMaterialExcerpts } from '../lib/materials';
import { ContractReview } from './ContractReview';
import type {
  GoalHints,
  LearningBrief,
  LearningItem,
  LearningType,
  MaterialDoc,
  MaterialSummary,
  OutcomeContract,
  UiLanguage,
} from '../types';

const TYPES: LearningType[] = ['course', 'quiz'];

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

const LEVEL_OPTIONS: ReadonlyArray<readonly ['new' | 'some' | 'confident', string]> = [
  ['new', 'Starting from scratch'],
  ['some', 'Some exposure'],
  ['confident', 'Confident with basics'],
];

const WEEKLY_OPTIONS: ReadonlyArray<readonly [number, string, string]> = [
  [90, '< 2h', '< 2 小时'],
  [240, '3–5h', '3–5 小时'],
  [480, '6–10h', '6–10 小时'],
];

function hintSummary(language: UiLanguage, hints: GoalHints): string {
  const zh = language === 'zh';
  const level = hints.currentLevel
    ? zh
      ? { new: '零基础', some: '有一些了解', confident: '基础扎实' }[hints.currentLevel]
      : {
          new: 'Starting from scratch',
          some: 'Some exposure',
          confident: 'Confident with basics',
        }[hints.currentLevel]
    : zh
      ? '零基础'
      : 'Starting from scratch';
  const time = hints.weeklyMinutes
    ? (WEEKLY_OPTIONS.find(([minutes]) => minutes === hints.weeklyMinutes)?.[zh ? 2 : 1] ??
      (zh ? '3–5 小时' : '3–5h'))
    : zh
      ? '3–5 小时'
      : '3–5h';
  return zh ? `${level} · 每周 ${time}` : `${level} · ${time}/week`;
}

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
      ? `LLM ${status.model ?? t('connected')}`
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
        'inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400',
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

export function GeneratorCard({
  emphasis = 'primary',
}: {
  emphasis?: 'primary' | 'secondary';
}) {
  const { addItem, notify, refreshAccount, openAuth } = useAppActions();
  const { language, t } = useAppPreferences();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const [type, setType] = useState<LearningType>('course');
  const [topic, setTopic] = useState('');
  const [inputFocused, setInputFocused] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [usingLlm, setUsingLlm] = useState(false);
  const [phase, setPhase] = useState(0);
  const [llmStatus, setLlmStatus] = useState<LlmStatus | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [brief, setBrief] = useState<LearningBrief>({});
  const [hints, setHints] = useState<GoalHints>({});
  const [contractStep, setContractStep] = useState(false);
  const [contracts, setContracts] = useState<OutcomeContract[]>([]);
  const [contractIndex, setContractIndex] = useState(0);
  const [contractLoading, setContractLoading] = useState(false);
  const [contractError, setContractError] = useState<string | null>(null);
  const [materials, setMaterials] = useState<MaterialDoc[]>([]);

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

  const clearConfirmation = () => {
    if (loading) return;
    setConfirming(false);
    setBrief({});
    setError(null);
  };

  const changeType = (next: LearningType) => {
    if (loading || contractLoading || next === type) return;
    setType(next);
    setConfirming(false);
    setBrief({});
    setHints({});
    setContractStep(false);
    setContracts([]);
    setContractError(null);
    setMaterials([]);
    setError(null);
    setPhase(0);
  };

  const setHintPatch = (patch: Partial<GoalHints>) => {
    setHints((current) => {
      const next = { ...current, ...patch };
      // Only clear a key that was explicitly toggled off; changing the other
      // hint must keep the existing selection in place.
      if ('currentLevel' in patch && patch.currentLevel === undefined) delete next.currentLevel;
      if ('weeklyMinutes' in patch && patch.weeklyMinutes === undefined) delete next.weeklyMinutes;
      return next;
    });
  };

  const applySuggestion = (suggestion: string) => {
    if (loading || contractLoading) return;
    setTopic(suggestion);
    setConfirming(false);
    setBrief({});
    setContractStep(false);
    setContracts([]);
    setContractError(null);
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
    context?: { contract?: OutcomeContract; hints?: GoalHints; materialDocs?: MaterialDoc[] },
  ) => {
    setConfirming(false);
    setContractError(null);
    setError(null);
    setPhase(0);
    setUsingLlm(status?.configured === true);
    setLoading(true);

    const controller = new AbortController();
    requestRef.current?.abort();
    requestRef.current = controller;

    const useLlm = status?.configured === true;
    let item: LearningItem | null = null;
    let usedLlm = false;
    let fallbackMessage: string | null = null;
    const materialExcerpts =
      context?.materialDocs && context.materialDocs.length > 0
        ? toMaterialExcerpts(
            context.materialDocs,
            [
              value,
              context.contract?.outcomeStatement ?? '',
              ...(context.contract?.criteria ?? []).map((criterion) => criterion.text),
            ].join(' '),
          )
        : undefined;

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
          context
            ? {
                contract: context.contract,
                goalHints: context.hints,
                materials: materialExcerpts,
              }
            : undefined,
        );
        if (controller.signal.aborted) return;
        item = result.item;
        usedLlm = true;
      } catch (caught) {
        if (controller.signal.aborted) return;
        if (isAccountGateLlmError(caught)) {
          window.clearInterval(interval);
          setLoading(false);
          setUsingLlm(false);
          setPhase(0);
          setError(describeLlmError(caught, language));
          if (caught instanceof LlmClientError && caught.code === 'auth_required') {
            openAuth('signin');
          }
          return;
        }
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

    if (context?.contract && item.type === 'course') {
      const materialSummaries: MaterialSummary[] = (context.materialDocs ?? []).map((material) => ({
        id: material.id,
        kind: material.kind,
        title: material.title,
        chars: material.chars,
        ...(material.sourceUrl ? { sourceUrl: material.sourceUrl } : {}),
        ...(material.pages ? { pages: material.pages } : {}),
      }));
      item = {
        ...item,
        outcomeContract: context.contract,
        ...(context.hints && Object.keys(context.hints).length > 0 ? { goalHints: context.hints } : {}),
        ...(materialSummaries.length > 0 ? { materials: materialSummaries } : {}),
      };
    }

    requestRef.current = null;
    addItem(item);
    void refreshAccount();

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

  const startContractStep = async (value: string, status: LlmStatus | null) => {
    if (contractLoading || loading) return;
    setConfirming(false);
    setError(null);
    setContractError(null);
    setContractLoading(true);
    let drafts: OutcomeContract[] = [];
    let blockedByAccount = false;
    try {
      if (status?.configured) {
        try {
          const result = await generateContractsWithLlm(value, language, hints);
          drafts = result.contracts;
        } catch (caught) {
          if (isAccountGateLlmError(caught)) {
            blockedByAccount = true;
            setContractError(describeLlmError(caught, language));
            if (caught instanceof LlmClientError && caught.code === 'auth_required') {
              openAuth('signin');
            }
          } else {
            notify(
              t('LLM fallback: {reason}. Local engine used.', {
                reason: describeLlmError(caught, language).replace(/[.。]$/, ''),
              }),
            );
          }
        }
      }
      if (blockedByAccount) return;
      if (drafts.length === 0) drafts = buildLocalContracts(value, language, hints);
      setContracts(drafts);
      setContractIndex(0);
      setContractStep(true);
    } catch (caught) {
      setContractError(describeLlmError(caught, language));
    } finally {
      setContractLoading(false);
    }
  };

  const confirmContract = async () => {
    if (loading || contractLoading) return;
    const value = topic.trim();
    const contract = contracts[contractIndex];
    if (!value || !contract) return;
    await runGeneration(value, llmStatus ?? LOCAL_STATUS, undefined, {
      contract,
      hints,
      materialDocs: materials,
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading || contractLoading || contractStep) return;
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
    setContractError(null);

    // Check the engine at the moment of generation.
    let freshStatus: LlmStatus | null = llmStatus;
    try {
      freshStatus = await refreshLlmStatus(true);
      setLlmStatus(freshStatus);
    } catch {
      freshStatus = freshStatus ?? LOCAL_STATUS;
    }

    if (type === 'course') {
      await startContractStep(value, freshStatus ?? LOCAL_STATUS);
      return;
    }

    if (freshStatus?.configured) {
      setBrief(defaultBriefFor());
      setConfirming(true);
      return;
    }

    await runGeneration(value, freshStatus ?? LOCAL_STATUS);
  };

  const suggestionsVisible =
    inputFocused &&
    topic.trim().length === 0 &&
    !loading &&
    !contractLoading &&
    !confirming &&
    !contractStep;
  const generatorIsPrimary = emphasis === 'primary';

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={cn(
        'generator-panel overflow-hidden p-5 sm:p-6',
        !generatorIsPrimary && 'generator-panel--secondary',
      )}
    >
      <div className="relative">
        <h2 className="text-[15px] font-medium leading-6 text-slate-200">
          {t('What do you want to learn?')}
        </h2>

        <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="relative min-w-0 flex-1">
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
                if (contractStep) {
                  setContractStep(false);
                  setContracts([]);
                }
                if (error) setError(null);
              }}
              onFocus={() => setInputFocused(true)}
              onBlur={() => setInputFocused(false)}
              readOnly={loading || contractLoading}
              maxLength={140}
              placeholder={PLACEHOLDERS[language][type]}
              autoComplete="off"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'generator-error' : undefined}
              className={cn(
                'h-12 w-full rounded-xl border bg-[var(--surface-input)] px-4 text-[15px] text-white outline-none transition placeholder:text-slate-400 read-only:opacity-70',
                error
                  ? 'border-rose-400/50 focus:border-rose-400 focus:ring-4 focus:ring-rose-500/10'
                  : 'border-[var(--line)] focus:border-brand-400/70 focus:ring-4 focus:ring-brand-500/10',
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

          {!confirming && !contractStep ? (
            <button
              type="submit"
              aria-busy={loading || contractLoading}
              aria-live="polite"
              className={cn(
                'focus-ring relative inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-xl px-5 text-[15px] font-semibold transition sm:w-auto sm:min-w-[180px]',
                generatorIsPrimary ? 'btn-primary text-white' : 'btn-secondary text-slate-100',
              )}
            >
              {loading || contractLoading ? (
                <Loader2 className="relative h-4 w-4 shrink-0 animate-spin" />
              ) : (
                <Sparkles className="relative h-4 w-4 shrink-0" strokeWidth={1.9} />
              )}
              <span className="relative">
                {contractLoading
                  ? t('Drafting your plan…')
                  : loading
                    ? `${loadingSteps[phase]}…`
                    : type === 'course'
                      ? t('Generate learning plan')
                      : t(`Generate ${type}`)}
              </span>
            </button>
          ) : null}
        </div>

        {contractLoading ? (
          <p className="mt-3 flex items-center gap-2 text-xs text-slate-400" role="status">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {t('Drafting your learning contract…')}
          </p>
        ) : null}

        {!confirming && !contractStep ? (
          <>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <div
                role="tablist"
                aria-label={t('What to generate')}
                onKeyDown={handleTypeTabKeyDown}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] p-1"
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
                      disabled={loading || contractLoading || contractStep}
                      onClick={() => changeType(entry)}
                      className={cn(
                        'focus-ring inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:opacity-60',
                        active
                          ? 'bg-brand-500/15 text-brand-100 ring-1 ring-inset ring-brand-400/35'
                          : 'text-slate-400 hover:bg-[var(--surface-subtle)] hover:text-slate-100',
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={active ? 2.1 : 1.8} />
                      {t(meta.label)}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                aria-expanded={advancedOpen}
                aria-controls="generator-advanced"
                onClick={() => setAdvancedOpen((current) => !current)}
                className="focus-ring inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-400 transition hover:bg-[var(--surface-subtle)] hover:text-slate-100"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {t('Adjust for my level (optional)')}
                <ChevronDown
                  className={cn('h-3.5 w-3.5 transition-transform', advancedOpen && 'rotate-180')}
                />
              </button>
              {!advancedOpen ? (
                <span className="text-sm text-slate-400">{hintSummary(language, hints)}</span>
              ) : null}
            </div>

            {advancedOpen ? (
              <div
                id="generator-advanced"
                className="mt-3 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] p-4"
              >
                {type === 'course' ? (
                  <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:gap-x-8">
                    <div>
                      <p className="text-xs font-medium text-slate-400">
                        {t('Your starting point')}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {LEVEL_OPTIONS.map(([value, label]) => {
                          const selected = hints.currentLevel === value;
                          return (
                            <button
                              key={value}
                              type="button"
                              aria-pressed={selected}
                              onClick={() =>
                                setHintPatch({ currentLevel: selected ? undefined : value })
                              }
                              className={cn(
                                'focus-ring inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition',
                                selected
                                  ? 'border-brand-400/45 bg-brand-500/15 font-medium text-brand-100'
                                  : 'border-[var(--line)] text-slate-400 hover:border-[var(--line-strong)] hover:text-slate-100',
                              )}
                            >
                              {selected ? (
                                <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                              ) : null}
                              {t(label)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-400">{t('Time per week')}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {WEEKLY_OPTIONS.map(([minutes, enLabel, zhLabel]) => {
                          const selected = hints.weeklyMinutes === minutes;
                          return (
                            <button
                              key={minutes}
                              type="button"
                              aria-pressed={selected}
                              onClick={() =>
                                setHintPatch({ weeklyMinutes: selected ? undefined : minutes })
                              }
                              className={cn(
                                'focus-ring inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition',
                                selected
                                  ? 'border-brand-400/45 bg-brand-500/15 font-medium text-brand-100'
                                  : 'border-[var(--line)] text-slate-400 hover:border-[var(--line-strong)] hover:text-slate-100',
                              )}
                            >
                              {selected ? (
                                <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                              ) : null}
                              {language === 'zh' ? zhLabel : enLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : null}
                <div
                  className={cn(
                    'flex flex-wrap items-center justify-between gap-3',
                    type === 'course' && 'mt-3 border-t border-[var(--line-subtle)] pt-3',
                  )}
                >
                  {type === 'course' ? (
                    <span className="text-xs text-slate-400">
                      {t('Optional — helps draft the plan')}
                    </span>
                  ) : (
                    <span />
                  )}
                  <EnginePill status={llmStatus} />
                </div>
              </div>
            ) : null}

            {suggestionsVisible ? (
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
                <span className="text-slate-400">{t('Try a topic')}</span>
                {SUGGESTIONS[language][type].map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => applySuggestion(suggestion)}
                    className="focus-ring rounded-lg px-2.5 py-1 text-slate-300 transition hover:bg-brand-500/10 hover:text-white"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            ) : null}
          </>
        ) : null}

        <div
          id="generator-panel"
          role="tabpanel"
          aria-labelledby={`generator-tab-${type}`}
        >
        {contractStep && contracts.length > 0 ? (
          <ContractReview
            topic={topic.trim()}
            language={language}
            emphasis={emphasis}
            llmConfigured={llmStatus?.configured === true}
            contracts={contracts}
            selectedIndex={contractIndex}
            draft={contracts[contractIndex]}
            onSelectIndex={setContractIndex}
            onChange={(next) =>
              setContracts((current) =>
                current.map((entry, index) => (index === contractIndex ? next : entry)),
              )
            }
            onBack={() => {
              setContractStep(false);
              setContracts([]);
              setContractError(null);
              setError(null);
            }}
            onRegenerate={() => void startContractStep(topic.trim(), llmStatus ?? LOCAL_STATUS)}
            regenerating={contractLoading}
            confirming={loading}
            onConfirm={() => void confirmContract()}
            error={contractError ?? error}
            materials={materials}
            onMaterialsChange={setMaterials}
          />
        ) : confirming ? (
          <div className="mt-5 border-t border-[var(--line)] pt-4">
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
                  className="h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface-input)] px-3 text-sm text-white outline-none transition focus:border-brand-400/70 focus:ring-4 focus:ring-brand-500/10"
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
                  className="h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface-input)] px-3 text-sm text-white outline-none transition focus:border-brand-400/70 focus:ring-4 focus:ring-brand-500/10"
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
                  className="h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface-input)] px-3 text-sm text-white outline-none transition focus:border-brand-400/70 focus:ring-4 focus:ring-brand-500/10"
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
                className={cn(
                  'focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold',
                  generatorIsPrimary ? 'btn-primary text-white' : 'btn-secondary text-slate-100',
                )}
              >
                <Sparkles className="h-4 w-4" strokeWidth={1.9} />
                {t('Confirm and generate')}
              </button>
            </div>
          </div>
        ) : loading ? (
          <GenerationProgress
            className="mt-4"
            title={`${loadingSteps[phase]}…`}
            description={
              usingLlm
                ? t(
                    'Only the outline is generated first. Each lesson, section or question is written when you open it.',
                  )
                : undefined
            }
            steps={loadingSteps}
            activeStep={phase}
            tone="brand"
          />
        ) : null}
        </div>
      </div>
    </form>
  );
}
