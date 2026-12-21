import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  MoreHorizontal,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { OutcomeContractCard } from '../components/OutcomeContractCard';
import { SharePathDialog } from '../components/SharePathDialog';
import { TypeBadge } from '../components/TypeBadge';
import { useAppActions, useAppData, useAppPreferences } from '../context/AppContext';
import { formatDate, formatDuration, getLessonCount, getQuizQuestionTotal } from '../lib/utils';
import { TYPE_META } from '../lib/visuals';
import type { Translator } from '../i18n';
import type { LearningItem } from '../types';

const CourseView = lazy(() =>
  import('./learn/CourseView').then((module) => ({ default: module.CourseView })),
);
const QuizView = lazy(() =>
  import('./learn/QuizView').then((module) => ({ default: module.QuizView })),
);

function ViewFallback({ t }: { t: Translator }) {
  return (
    <div
      className="soft-card rounded-3xl p-8 text-center text-sm text-slate-400"
      role="status"
      aria-live="polite"
    >
      {t('Preparing your learning space...')}
    </div>
  );
}

function unitSummary(item: LearningItem, t: Translator): string {
  switch (item.type) {
    case 'course':
      return t('{lessons} lessons in {modules} modules', {
        lessons: getLessonCount(item),
        modules: item.modules.length,
      });
    case 'roadmap':
      return t('{nodes} milestones across {stages} stages', {
        nodes: item.nodes.length,
        stages: item.stages.length,
      });
    case 'guide':
      return t('{sections} sections, {outcomes} outcomes', {
        sections: item.sections.length,
        outcomes: item.outcomes.length,
      });
    case 'quiz':
      return t('{count} questions, {score}% to pass', {
        count: getQuizQuestionTotal(item),
        score: item.passScore,
      });
  }
}

export function Learn() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data } = useAppData();
  const { touchItem, resetItemProgress, deleteItem, updateItem } = useAppActions();
  const { language, t } = useAppPreferences();
  const [dialog, setDialog] = useState<'reset' | 'delete' | 'share' | null>(null);
  const [viewVersion, setViewVersion] = useState(0);
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (id) touchItem(id);
    // Only re-run when opening a different path, not when progress changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!actionsOpen) return;
    const closeOnPointerDown = (event: PointerEvent) => {
      if (!actionsRef.current?.contains(event.target as Node)) setActionsOpen(false);
    };
    const closeOnKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActionsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnPointerDown);
    document.addEventListener('keydown', closeOnKeyDown);
    return () => {
      document.removeEventListener('pointerdown', closeOnPointerDown);
      document.removeEventListener('keydown', closeOnKeyDown);
    };
  }, [actionsOpen]);

  const item = data.items.find((entry) => entry.id === id);

  if (!item || !id) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-2xl border border-rose-400/20 bg-rose-500/10 text-rose-300">
          <AlertTriangle className="h-7 w-7" strokeWidth={1.7} />
        </span>
        <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {t("This path isn't in your library")}
        </h1>
        <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">
          {t('It may have been deleted, or the link belongs to a path saved under a different account on this device.')}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Link
            to="/library"
            className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-5 text-sm font-medium text-slate-200 transition hover:bg-[var(--surface-hover)]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} />
            {t('Back to library')}
          </Link>
          <Link
            to="/"
            className="btn-primary focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white"
          >
            <Sparkles className="h-4 w-4" strokeWidth={1.9} />
            {t('Generate a new path')}
          </Link>
        </div>
      </div>
    );
  }

  if (item.type !== 'course' && item.type !== 'quiz') {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-2xl border border-rose-400/20 bg-rose-500/10 text-rose-300">
          <AlertTriangle className="h-7 w-7" strokeWidth={1.7} />
        </span>
        <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {t('This learning format is no longer available')}
        </h1>
        <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">
          {t('Roadmaps and guides have been removed from Skilltrail. Your other paths are still in the library.')}
        </p>
        <Link
          to="/library"
          className="focus-ring mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-5 text-sm font-medium text-slate-200 transition hover:bg-[var(--surface-hover)]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2} />
          {t('Back to library')}
        </Link>
      </div>
    );
  }

  const meta = TYPE_META[item.type];
  const MetaIcon = meta.Icon;

  return (
    <div className="w-full px-4 pb-24 pt-5 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label={t('Breadcrumb')}
          className="flex min-w-0 items-center gap-2 text-sm"
        >
          <Link
            to="/library"
            className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-lg text-slate-400 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} />
            {t('Library')}
          </Link>
          <span className="text-slate-600">/</span>
          <span className="truncate text-slate-500">{item.title}</span>
        </nav>

        <div ref={actionsRef} className="relative flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => {
              setActionsOpen(false);
              setDialog('reset');
            }}
            className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-400 transition hover:bg-[var(--surface-subtle)] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.9} />
            {t('Reset progress')}
          </button>
          <button
            type="button"
            aria-label={t('More actions')}
            title={t('More actions')}
            aria-expanded={actionsOpen}
            aria-haspopup="menu"
            onClick={() => setActionsOpen((open) => !open)}
            className="focus-ring grid h-9 w-9 place-items-center rounded-lg text-slate-400 transition hover:bg-[var(--surface-subtle)] hover:text-white"
          >
            <MoreHorizontal className="h-4 w-4" strokeWidth={1.9} />
          </button>
          {actionsOpen ? (
            <div
              role="menu"
              className="absolute right-0 top-full z-30 mt-2 w-48 rounded-xl border border-[var(--line)] bg-[var(--surface-popover)] p-1.5 shadow-[var(--elev-2)]"
            >
              {item.type === 'course' ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setActionsOpen(false);
                    setDialog('share');
                  }}
                  className="focus-ring flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-300 transition hover:bg-[var(--surface-subtle)] hover:text-white"
                >
                  <Share2 className="h-3.5 w-3.5" strokeWidth={1.9} />
                  {item.community ? t('Manage shared path') : t('Share this path')}
                </button>
              ) : null}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setActionsOpen(false);
                  setDialog('delete');
                }}
                className="focus-ring flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-300 transition hover:bg-rose-500/10"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.9} />
                {t('Delete')}
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <header className="mt-4 animate-fade-up">
        <div className="flex flex-wrap items-center gap-2">
          <TypeBadge type={item.type} size="md" />
          <span className="rounded-full border border-[var(--line)] bg-[var(--surface-faint)] px-3 py-1.5 text-xs font-medium text-slate-400">
            {t(item.level)}
          </span>
          <span className="text-xs text-slate-500">
            {t('Added {date}', {
              date: formatDate(item.createdAt, language === 'zh' ? 'zh-CN' : 'en-US'),
            })}
          </span>
        </div>

        <h1 className="mt-3 max-w-4xl font-display text-2xl font-bold leading-tight tracking-tight text-white sm:text-[30px]">
          {item.title}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400 sm:text-[15px]">
          {item.description}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" strokeWidth={1.8} />
            {t('{time} estimated', {
              time: formatDuration(item.estimatedMinutes, language),
            })}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MetaIcon className="h-3.5 w-3.5" strokeWidth={1.8} />
            {unitSummary(item, t)}
          </span>
          {item.tags.length > 0 ? (
            <span className="hidden flex-wrap items-center gap-1.5 sm:flex">
              {item.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-[var(--line-subtle)] bg-[var(--surface-faint)] px-2 py-0.5 text-[11px] leading-4 text-slate-500"
                >
                  {tag}
                </span>
              ))}
            </span>
          ) : null}
        </div>

        {item.type === 'course' && item.outcomeContract ? (
          <OutcomeContractCard contract={item.outcomeContract} className="mt-4 max-w-4xl" defaultOpen={false} />
        ) : null}
        {item.type === 'course' && item.origin ? (
          <p className="mt-2 text-[11px] text-slate-500">
            {t('Reused from {author}’s shared path (v{version})', {
              author: item.origin.authorName || t('another learner'),
              version: item.origin.version,
            })}
          </p>
        ) : null}
      </header>

      <div className="mt-6">
        <Suspense fallback={<ViewFallback t={t} />}>
          {item.type === 'course' ? (
            <CourseView key={`${item.id}-${viewVersion}`} item={item} />
          ) : (
            <QuizView key={`${item.id}-${viewVersion}`} item={item} />
          )}
        </Suspense>
      </div>

      <ConfirmDialog
        open={dialog === 'reset'}
        title={t('Reset all progress?')}
        description={t('Completed lessons and quiz attempts for “{title}” will be cleared. The outline itself stays in your library.', {
          title: item.title,
        })}
        confirmLabel={t('Reset progress')}
        cancelLabel={t('Cancel')}
        tone="warning"
        icon="reset"
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          resetItemProgress(item.id);
          setViewVersion((value) => value + 1);
          setDialog(null);
        }}
      />

      <ConfirmDialog
        open={dialog === 'delete'}
        title={t('Delete “{title}”?', { title: item.title })}
        description={t('This removes the path and its progress from this device. It cannot be undone.')}
        confirmLabel={t('Delete path')}
        cancelLabel={t('Cancel')}
        tone="danger"
        icon="trash"
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          deleteItem(item.id);
          setDialog(null);
          navigate('/library');
        }}
      />

      {dialog === 'share' && item.type === 'course' ? (
        <SharePathDialog
          item={item}
          onClose={() => setDialog(null)}
          onPublished={(communityId, version, authorName) => {
            updateItem(item.id, (current) =>
              current.type === 'course'
                ? {
                    ...current,
                    community: {
                      id: communityId,
                      version,
                      publishedAt: new Date().toISOString(),
                      ...(authorName ? { authorName } : {}),
                    },
                  }
                : current,
            );
          }}
          onUnpublished={() => {
            updateItem(item.id, (current) => {
              if (current.type !== 'course') return current;
              const copy = { ...current };
              delete copy.community;
              return copy;
            });
          }}
        />
      ) : null}
    </div>
  );
}
