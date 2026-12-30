import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Flag,
  Loader2,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import { OutcomeContractCard } from '../components/OutcomeContractCard';
import { useAppActions, useAppPreferences } from '../context/AppContext';
import {
  cloneSharedPath,
  getSharedPath,
  listSharedPaths,
  recordSharedPathReuse,
  reportSharedPath,
  submitPathFeedback,
} from '../lib/community';
import { describeLlmError } from '../engine/llm';
import { formatDuration } from '../lib/utils';
import type {
  FeedbackCapstone,
  FeedbackDifficulty,
  FeedbackTime,
  PathFeedbackSummary,
  SharedPath,
  SharedPathSummary,
} from '../types';

function FeedbackSummaryView({ summary }: { summary: PathFeedbackSummary }) {
  const { t } = useAppPreferences();
  const difficultyLabels: Record<FeedbackDifficulty, string> = {
    'too-easy': t('Too easy'),
    matched: t('Just right'),
    'too-hard': t('Too hard'),
  };
  const timeLabels: Record<FeedbackTime, string> = {
    shorter: t('Shorter than expected'),
    matched: t('As expected'),
    longer: t('Longer than expected'),
  };
  const capstoneLabels: Record<FeedbackCapstone, string> = {
    passed: t('Capstone passed'),
    failed: t('Capstone attempted'),
    'not-yet': t('Capstone not yet'),
  };
  return (
    <div className="rounded-2xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-xs font-semibold text-slate-300">{t('Learner feedback')}</p>
        <span className="text-[11px] text-slate-500">
          {t('{count} responses · {completed} completed', {
            count: summary.count,
            completed: summary.completedCount,
          })}
        </span>
      </div>
      {summary.count === 0 ? (
        <p className="mt-2 text-[11px] leading-5 text-slate-500">
          {t('No structured feedback yet. Feedback is self-reported by learners.')}
        </p>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {t('Difficulty fit')}
            </p>
            <ul className="mt-1 space-y-0.5 text-[11px] text-slate-400">
              {(Object.keys(difficultyLabels) as FeedbackDifficulty[]).map((key) => (
                <li key={key} className="flex justify-between gap-2">
                  <span>{difficultyLabels[key]}</span>
                  <span className="tabular-nums text-slate-300">{summary.difficulty[key] ?? 0}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {t('Time estimate')}
            </p>
            <ul className="mt-1 space-y-0.5 text-[11px] text-slate-400">
              {(Object.keys(timeLabels) as FeedbackTime[]).map((key) => (
                <li key={key} className="flex justify-between gap-2">
                  <span>{timeLabels[key]}</span>
                  <span className="tabular-nums text-slate-300">{summary.time[key] ?? 0}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {t('Capstone')}
            </p>
            <ul className="mt-1 space-y-0.5 text-[11px] text-slate-400">
              {(Object.keys(capstoneLabels) as FeedbackCapstone[]).map((key) => (
                <li key={key} className="flex justify-between gap-2">
                  <span>{capstoneLabels[key]}</span>
                  <span className="tabular-nums text-slate-300">{summary.capstone[key] ?? 0}</span>
                </li>
              ))}
            </ul>
            {summary.clarityAvg !== null ? (
              <p className="mt-2 text-[11px] text-slate-500">
                {t('Task clarity: {score} / 5', { score: summary.clarityAvg })}
              </p>
            ) : null}
          </div>
        </div>
      )}
      {summary.recent.length > 0 ? (
        <ul className="mt-4 space-y-2 border-t border-[var(--line-subtle)] pt-3">
          {summary.recent.map((entry, index) => (
            <li key={`${entry.createdAt}-${index}`} className="text-[11px] leading-5 text-slate-400">
              <span className="text-slate-300">
                v{entry.version} · {entry.completed ? t('Completed') : t('In progress')} · {difficultyLabels[entry.difficulty]}
              </span>
              {entry.comment ? <span className="mt-0.5 block text-slate-500">{entry.comment}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function Community() {
  const { t, language } = useAppPreferences();
  const [query, setQuery] = useState('');
  const [paths, setPaths] = useState<SharedPathSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(() => {
      listSharedPaths(query)
        .then((result) => {
          if (!active) return;
          setPaths(result);
        })
        .catch(() => {
          if (active) setError(t('Could not load the shared library.'));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, t, tick]);

  return (
    <div className="mx-auto max-w-[1600px] px-4 pb-24 pt-8 sm:px-6 sm:pt-10 lg:px-8">
      <div className="flex animate-fade-up flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-300/90">
            {t('Shared paths')}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-[38px] sm:leading-tight">
            {t('Learn from paths other people finished')}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400 sm:text-[15px]">
            {t('Reuse a learning contract, course outline and acceptance criteria. Reuse your own copy and leave structured feedback for the next learner.')}
          </p>
        </div>
        <label className="relative block w-full md:w-72">
          <span className="sr-only">{t('Search shared paths')}</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Search shared paths')}
            className="h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface-input)] pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-brand-400/70 focus:ring-4 focus:ring-brand-500/10"
          />
        </label>
      </div>

      {loading ? (
        <div className="mt-10 flex items-center justify-center gap-2 text-sm text-slate-500" role="status">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('Loading shared paths…')}
        </div>
      ) : error ? (
        <div className="soft-card mt-8 flex flex-col items-center rounded-3xl px-6 py-12 text-center">
          <AlertTriangle className="h-6 w-6 text-amber-300" />
          <p className="mt-3 text-sm text-slate-400">{error}</p>
          <button
            type="button"
            onClick={() => setTick((value) => value + 1)}
            className="focus-ring mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-faint)] px-3 text-xs font-medium text-slate-300"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t('Try again')}
          </button>
        </div>
      ) : paths.length === 0 ? (
        <div className="soft-card mt-8 flex flex-col items-center rounded-3xl px-6 py-16 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl border border-[var(--line)] bg-[var(--surface-faint)] text-slate-500">
            <BookOpen className="h-6 w-6" strokeWidth={1.7} />
          </span>
          <h2 className="mt-5 font-display text-2xl font-bold tracking-tight text-white">
            {query.trim() ? t('No shared paths match your search') : t('No shared paths yet')}
          </h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">
            {t('Generate a course, review its learning contract, then choose “Share this path” from the course menu.')}
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {paths.map((path) => {
            const passRate = path.capstonePassRate;
            return (
              <Link
                key={path.id}
                to={`/community/${path.id}`}
                className="soft-card soft-card-interactive flex flex-col rounded-3xl p-5 transition hover:border-brand-400/30 sm:p-6"
              >
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="rounded-full border border-[var(--line)] bg-[var(--surface-faint)] px-2.5 py-1 font-medium text-slate-400">
                    {t(path.level)}
                  </span>
                  <span className="rounded-full border border-[var(--line)] bg-[var(--surface-faint)] px-2.5 py-1 text-slate-500">
                    v{path.version}
                  </span>
                  {path.materialTitles.length > 0 ? (
                    <span className="rounded-full border border-brand-400/20 bg-brand-500/10 px-2.5 py-1 text-brand-200">
                      {t('{count} materials', { count: path.materialTitles.length })}
                    </span>
                  ) : null}
                </div>
                <h2 className="mt-3 font-display text-xl font-bold tracking-tight text-white">
                  {path.title}
                </h2>
                <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-brand-200/80">
                  {path.outcomeStatement}
                </p>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-400">
                  {path.description}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--line-subtle)] pt-3 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    {formatDuration(path.estimatedMinutes, language)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5" />
                    {t('{count} lessons', { count: path.lessonsCount })}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" />
                    {t('{count} reuses', { count: path.reuseCount })}
                  </span>
                  {passRate !== null ? (
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t('{score}% passed the capstone', { score: passRate })}
                    </span>
                  ) : null}
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>
                    {path.authorName ? t('by {author}', { author: path.authorName }) : t('Shared by a learner')}
                  </span>
                  <span className="inline-flex items-center gap-1 text-brand-200">
                    {t('View path')}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CommunityPath() {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t, language } = useAppPreferences();
  const { addItem, notify } = useAppActions();
  const [shared, setShared] = useState<SharedPath | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(true);
  const [reused, setReused] = useState(false);
  const [difficulty, setDifficulty] = useState<FeedbackDifficulty>('matched');
  const [time, setTime] = useState<FeedbackTime>('matched');
  const [clarity, setClarity] = useState(4);
  const [capstone, setCapstone] = useState<FeedbackCapstone>('not-yet');
  const [background, setBackground] = useState('');
  const [comment, setComment] = useState('');
  const [reported, setReported] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getSharedPath(id)
      .then((result) => {
        if (active) setShared(result);
      })
      .catch(() => {
        if (active) setError(t('That shared path could not be found.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, t, tick]);

  const modules = useMemo(() => shared?.modules ?? [], [shared]);

  const reuse = async () => {
    if (!shared || busy) return;
    setBusy(true);
    try {
      const clone = cloneSharedPath(shared);
      addItem(clone);
      void recordSharedPathReuse(shared.id).catch(() => undefined);
      notify(t('Shared path added to your library'));
      navigate(`/learn/${clone.id}`);
    } catch (caught) {
      setFormError(describeLlmError(caught, language));
    } finally {
      setBusy(false);
    }
  };

  const submitFeedback = async () => {
    if (!shared || busy) return;
    setBusy(true);
    setFormError(null);
    setFeedbackMessage(null);
    try {
      const result = await submitPathFeedback(shared.id, {
        version: shared.version,
        reused,
        completed,
        difficulty,
        time,
        clarity,
        capstone,
        ...(background.trim() ? { background: background.trim() } : {}),
        ...(comment.trim() ? { comment: comment.trim() } : {}),
      });
      setShared((current) =>
        current
          ? {
              ...current,
              feedback: result.feedback,
              feedbackCount: result.feedback.count,
              completionCount: result.feedback.completedCount,
            }
          : current,
      );
      setComment('');
      setBackground('');
      setFeedbackMessage(t('Thanks — your feedback helps the next learner.'));
    } catch (caught) {
      setFormError(describeLlmError(caught, language));
    } finally {
      setBusy(false);
    }
  };

  const report = async () => {
    if (!shared || reported) return;
    try {
      await reportSharedPath(shared.id, 'Reported from the path page');
      setReported(true);
    } catch {
      setFormError(t('Could not send the report.'));
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-slate-500" role="status">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t('Loading shared path…')}
      </div>
    );
  }

  if (error || !shared) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
        <AlertTriangle className="h-7 w-7 text-amber-300" />
        <h1 className="mt-4 font-display text-2xl font-bold text-white">
          {t('That shared path could not be found.')}
        </h1>
        <button
          type="button"
          onClick={() => setTick((value) => value + 1)}
          className="focus-ring mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-4 text-sm text-slate-300"
        >
          <RefreshCw className="h-4 w-4" />
          {t('Try again')}
        </button>
        <Link to="/community" className="mt-3 text-xs text-slate-500 hover:text-white">
          {t('Back to shared paths')}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pb-24 pt-8 sm:px-6 sm:pt-10">
      <Link
        to="/community"
        className="focus-ring inline-flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('Back to shared paths')}
      </Link>

      <header className="mt-4">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <span className="rounded-full border border-[var(--line)] bg-[var(--surface-faint)] px-2.5 py-1 text-slate-400">
            {t(shared.level)}
          </span>
          <span>v{shared.version}</span>
          <span>{formatDuration(shared.estimatedMinutes, language)}</span>
          <span>
            {t('{count} lessons', { count: shared.lessonsCount })}
          </span>
        </div>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-white">{shared.title}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">{shared.description}</p>
        <p className="mt-2 text-xs text-slate-500">
          {shared.authorName ? t('Shared by {author}', { author: shared.authorName }) : t('Shared by a learner')}
          {' · '}
          {t('{count} reuses', { count: shared.reuseCount })}
          {' · '}
          {t('{count} responses', { count: shared.feedbackCount })}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void reuse()}
            disabled={busy}
            className="btn-primary focus-ring inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookOpen className="h-4 w-4" />}
            {t('Reuse this path')}
          </button>
          <button
            type="button"
            onClick={() => void report()}
            disabled={reported}
            className="focus-ring inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-slate-500 transition hover:text-rose-300 disabled:opacity-50"
          >
            <Flag className="h-3.5 w-3.5" />
            {reported ? t('Reported') : t('Report this path')}
          </button>
        </div>
      </header>

      <section className="mt-6">
        <OutcomeContractCard contract={shared.contract} defaultOpen />
      </section>

      <section className="mt-6">
        <h2 className="font-display text-xl font-bold tracking-tight text-white">{t('Course outline')}</h2>
        <div className="mt-3 space-y-3">
          {modules.map((mod, moduleIndex) => (
            <details
              key={mod.id}
              open={moduleIndex === 0}
              className="rounded-2xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] px-4 py-3"
            >
              <summary className="cursor-pointer list-none text-sm font-semibold text-slate-200 [&::-webkit-details-marker]:hidden">
                {moduleIndex + 1}. {mod.title}
                <span className="ml-2 text-[11px] font-normal text-slate-500">{mod.summary}</span>
              </summary>
              <ul className="mt-2 space-y-2 border-t border-[var(--line-subtle)] pt-2">
                {mod.lessons.map((lesson) => (
                  <li key={lesson.id} className="text-xs leading-5">
                    <span className="font-medium text-slate-300">{lesson.title}</span>
                    <span className="text-slate-500"> — {lesson.summary}</span>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
        {shared.materialTitles.length > 0 ? (
          <p className="mt-3 text-[11px] leading-5 text-slate-500">
            {t('Reference materials used by the author')}: {shared.materialTitles.join(' / ')}
          </p>
        ) : null}
      </section>

      <section className="mt-8">
        <FeedbackSummaryView summary={shared.feedback} />
      </section>

      <section className="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--surface-faint)] p-4 sm:p-5">
        <h2 className="font-display text-lg font-bold tracking-tight text-white">{t('Share your experience')}</h2>
        <p className="mt-1 text-[11px] leading-5 text-slate-500">
          {t('Feedback is structured and self-reported. Completion and capstone results are not verified by an account.')}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={reused}
              onChange={(event) => setReused(event.target.checked)}
              className="h-4 w-4 accent-[var(--color-brand-500)]"
            />
            {t('I reused this path')}
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={completed}
              onChange={(event) => setCompleted(event.target.checked)}
              className="h-4 w-4 accent-[var(--color-brand-500)]"
            />
            {t('I completed the path')}
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-400">{t('Difficulty fit')}</span>
            <select
              value={difficulty}
              onChange={(event) => setDifficulty(event.target.value as FeedbackDifficulty)}
              className="h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-input)] px-2.5 text-xs text-white outline-none focus:border-brand-400/60"
            >
              <option value="too-easy">{t('Too easy')}</option>
              <option value="matched">{t('Just right')}</option>
              <option value="too-hard">{t('Too hard')}</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-400">{t('Time estimate')}</span>
            <select
              value={time}
              onChange={(event) => setTime(event.target.value as FeedbackTime)}
              className="h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-input)] px-2.5 text-xs text-white outline-none focus:border-brand-400/60"
            >
              <option value="shorter">{t('Shorter than expected')}</option>
              <option value="matched">{t('As expected')}</option>
              <option value="longer">{t('Longer than expected')}</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-400">{t('Capstone outcome')}</span>
            <select
              value={capstone}
              onChange={(event) => setCapstone(event.target.value as FeedbackCapstone)}
              className="h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-input)] px-2.5 text-xs text-white outline-none focus:border-brand-400/60"
            >
              <option value="passed">{t('Capstone passed')}</option>
              <option value="failed">{t('Capstone attempted')}</option>
              <option value="not-yet">{t('Capstone not yet')}</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-400">
              {t('Task clarity: {score} / 5', { score: clarity })}
            </span>
            <input
              type="range"
              min={1}
              max={5}
              value={clarity}
              onChange={(event) => setClarity(Number(event.target.value))}
              className="w-full accent-[var(--color-brand-500)]"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[11px] font-medium text-slate-400">
              {t('Your background (optional)')}
            </span>
            <input
              value={background}
              onChange={(event) => setBackground(event.target.value)}
              maxLength={200}
              placeholder={t('e.g. beginner, 3 hours per week')}
              className="h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-input)] px-2.5 text-xs text-white outline-none placeholder:text-slate-600 focus:border-brand-400/60"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[11px] font-medium text-slate-400">
              {t('What worked or what should improve (optional)')}
            </span>
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              maxLength={1000}
              rows={3}
              className="w-full resize-y rounded-lg border border-[var(--line)] bg-[var(--surface-input)] px-2.5 py-2 text-xs leading-5 text-white outline-none focus:border-brand-400/60"
            />
          </label>
        </div>
        {formError ? (
          <p role="alert" className="mt-2 text-xs text-rose-300">
            {formError}
          </p>
        ) : null}
        {feedbackMessage ? (
          <p role="status" className="mt-2 text-xs text-emerald-300">
            {feedbackMessage}
          </p>
        ) : null}
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => void submitFeedback()}
            disabled={busy}
            className="btn-primary focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {t('Submit feedback')}
          </button>
        </div>
      </section>
    </div>
  );
}
