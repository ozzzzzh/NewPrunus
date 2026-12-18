import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Clock, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TypeBadge } from '../components/TypeBadge';
import { useApp } from '../context/AppContext';
import { formatDate, formatDuration, getLessonCount, getQuizQuestionTotal } from '../lib/utils';
import { TYPE_META } from '../lib/visuals';
import type { Translator } from '../i18n';
import type { LearningItem } from '../types';
import { CourseView } from './learn/CourseView';
import { GuideView } from './learn/GuideView';
import { QuizView } from './learn/QuizView';
import { RoadmapView } from './learn/RoadmapView';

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
      return t('{sections} sections · {outcomes} outcomes', {
        sections: item.sections.length,
        outcomes: item.outcomes.length,
      });
    case 'quiz':
      return t('{count} questions · {score}% to pass', {
        count: getQuizQuestionTotal(item),
        score: item.passScore,
      });
  }
}

export function Learn() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data, touchItem, resetItemProgress, deleteItem, language, t } = useApp();
  const [dialog, setDialog] = useState<'reset' | 'delete' | null>(null);
  const [viewVersion, setViewVersion] = useState(0);

  useEffect(() => {
    if (id) touchItem(id);
    // Only re-run when opening a different path, not when progress changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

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
            className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-5 text-sm font-medium text-slate-200 transition hover:bg-white/[0.06]"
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

  const meta = TYPE_META[item.type];
  const MetaIcon = meta.Icon;

  return (
    <div className="mx-auto max-w-[2400px] px-4 pb-24 pt-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/library"
          className="focus-ring inline-flex items-center gap-1.5 rounded-lg text-sm text-slate-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2} />
          {t('Library')}
        </Link>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setDialog('reset')}
            className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 text-xs font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.9} />
            {t('Reset progress')}
          </button>
          <button
            type="button"
            onClick={() => setDialog('delete')}
            className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 text-xs font-medium text-rose-300 transition hover:border-rose-400/25 hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.9} />
            {t('Delete')}
          </button>
        </div>
      </div>

      <header className="mt-5 animate-fade-up">
        <div className="flex flex-wrap items-center gap-2">
          <TypeBadge type={item.type} size="md" />
          <span className="rounded-full border border-white/[0.07] bg-white/[0.025] px-3 py-1.5 text-xs font-medium text-slate-400">
            {t(item.level)}
          </span>
          <span className="text-xs text-slate-500">
            {t('Added {date}', {
              date: formatDate(item.createdAt, language === 'zh' ? 'zh-CN' : 'en-US'),
            })}
          </span>
        </div>

        <h1 className="mt-4 max-w-4xl font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl">
          {item.title}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400 sm:text-[15px]">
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
            <span className="hidden items-center gap-1.5 sm:inline-flex">
              {item.tags.join(' · ')}
            </span>
          ) : null}
        </div>
      </header>

      <div className="mt-7">
        {item.type === 'course' ? (
          <CourseView key={`${item.id}-${viewVersion}`} item={item} />
        ) : item.type === 'roadmap' ? (
          <RoadmapView key={`${item.id}-${viewVersion}`} item={item} />
        ) : item.type === 'guide' ? (
          <GuideView key={`${item.id}-${viewVersion}`} item={item} />
        ) : (
          <QuizView key={`${item.id}-${viewVersion}`} item={item} />
        )}
      </div>

      <ConfirmDialog
        open={dialog === 'reset'}
        title={t('Reset all progress?')}
        description={t('Completed lessons, milestones, read sections and quiz attempts for “{title}” will be cleared. The outline itself stays in your library.', {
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
    </div>
  );
}
