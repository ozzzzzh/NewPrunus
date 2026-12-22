import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  ListChecks,
  ListTree,
  Loader2,
  Network,
  RefreshCw,
  Sprout,
  Trophy,
} from 'lucide-react';
import { AnnotationNotePopover } from '../../components/AnnotationNotePopover';
import { CourseOutline } from '../../components/CourseOutline';
import { AnnotationRemoveContext } from '../../components/annotationContext';
import { GenerationProgress } from '../../components/GenerationProgress';
import { LessonContent } from '../../components/LessonContent';
import { LessonExercises } from '../../components/LessonExercises';
import { LessonSelectionToolbar } from '../../components/LessonSelectionToolbar';
import { ProgressRing } from '../../components/Progress';
import {
  EMPTY_ANNOTATIONS,
  EMPTY_HIGHLIGHTS,
  ReadingAnnotationContext,
  ReadingHighlightContext,
  RichText,
  type AnnotationMark,
  type HighlightMark,
} from '../../components/RichText';
import { useAppActions, useAppPreferences } from '../../context/AppContext';
import { generateLessonExercises } from '../../engine/llm';
import { useCourseLessonLoader } from '../../hooks/useCourseLessonLoader';
import { useLessonSelection } from '../../hooks/useLessonSelection';
import {
  addKnowledgeNode,
  createKnowledgeNode,
  createKnowledgeTree,
} from '../../lib/knowledgeTree';
import { DEFAULT_HIGHLIGHT_COLOR, isHighlightColor } from '../../lib/highlightColors';
import { scrollElementIntoView } from '../../lib/scroll';
import { cn, isLessonLoaded, uid } from '../../lib/utils';
import type { CourseItem, CourseLesson, HighlightColor, LessonAnnotation } from '../../types';

const KnowledgeCanvas = lazy(() =>
  import('../../components/KnowledgeCanvas').then((module) => ({
    default: module.KnowledgeCanvas,
  })),
);

const CANVAS_WIDTH_KEY = 'skilltrail.v1.canvas-width';
const OUTLINE_COLLAPSED_KEY = 'skilltrail.v1.outline-collapsed';
const CANVAS_COLLAPSED_KEY = 'skilltrail.v1.canvas-collapsed';
const CANVAS_MIN_WIDTH = 360;
const CANVAS_MAX_WIDTH = 640;
const CANVAS_DEFAULT_WIDTH = 520;

function readFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string, value: boolean): void {
  try {
    window.localStorage.setItem(key, value ? '1' : '0');
  } catch {
    // Layout preferences are best-effort; ignore blocked storage.
  }
}

function clampCanvasWidth(value: number): number {
  return Math.min(CANVAS_MAX_WIDTH, Math.max(CANVAS_MIN_WIDTH, Math.round(value)));
}

function readCanvasWidth(): number {
  try {
    const raw = window.localStorage.getItem(CANVAS_WIDTH_KEY);
    const parsed = raw ? Number(raw) : Number.NaN;
    return Number.isFinite(parsed) ? clampCanvasWidth(parsed) : CANVAS_DEFAULT_WIDTH;
  } catch {
    return CANVAS_DEFAULT_WIDTH;
  }
}

function CanvasFallback({ label }: { label: string }) {
  return (
    <div
      className="flex h-full min-h-[480px] items-center justify-center gap-2 rounded-2xl border border-[var(--knowledge-border)] bg-[var(--knowledge-canvas-bg)] text-xs text-slate-500"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-4 w-4 animate-spin" />
      {label}
    </div>
  );
}

export function CourseView({ item }: { item: CourseItem }) {
  const { toggleUnit, updateItem, notify, undoItemEdit, canUndoItemEdit } = useAppActions();
  const { language, t } = useAppPreferences();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const allLessons = useMemo(
    () => item.modules.flatMap((module) => module.lessons),
    [item.modules],
  );
  const doneSet = useMemo(
    () => new Set(item.progress.completedLessonIds),
    [item.progress.completedLessonIds],
  );
  const total = allLessons.length;
  const done = allLessons.filter((lesson) => doneSet.has(lesson.id)).length;
  const progress = total === 0 ? 0 : Math.round((done / total) * 100);
  const nextLesson = allLessons.find((lesson) => !doneSet.has(lesson.id));

  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(() => {
    const requested = searchParams.get('lesson');
    if (requested && allLessons.some((lesson) => lesson.id === requested)) return requested;
    return nextLesson?.id ?? allLessons[0]?.id ?? null;
  });
  const selectedLesson: CourseLesson | undefined = allLessons.find(
    (lesson) => lesson.id === selectedLessonId,
  );
  const selectedIndex = selectedLesson
    ? allLessons.findIndex((lesson) => lesson.id === selectedLesson.id)
    : -1;
  const selectedModuleIndex = selectedLesson
    ? item.modules.findIndex((module) =>
        module.lessons.some((lesson) => lesson.id === selectedLesson.id),
      )
    : -1;
  const selectedModule =
    selectedModuleIndex >= 0 ? item.modules[selectedModuleIndex] : undefined;
  const selectedLessonIndex =
    selectedModule && selectedLesson
      ? selectedModule.lessons.findIndex((lesson) => lesson.id === selectedLesson.id)
      : -1;
  const selectedDone = selectedLesson ? doneSet.has(selectedLesson.id) : false;
  const selectedLoaded = selectedLesson ? isLessonLoaded(selectedLesson) : false;
  const selectedHasExercises = Boolean(selectedLesson?.exercises?.length);
  const canLazyLoad =
    item.packId === 'llm' || item.packId === 'community' || Boolean(item.origin);
  const nextAfterSelected =
    selectedIndex >= 0 && selectedIndex < allLessons.length - 1
      ? allLessons[selectedIndex + 1]
      : undefined;
  const previousBeforeSelected =
    selectedIndex > 0 ? allLessons[selectedIndex - 1] : undefined;

  const [canvasWidth, setCanvasWidthState] = useState(readCanvasWidth);
  const setCanvasWidth = useCallback((next: number) => {
    setCanvasWidthState(clampCanvasWidth(next));
  }, []);
  const [outlineCollapsed, setOutlineCollapsed] = useState(() =>
    readFlag(OUTLINE_COLLAPSED_KEY),
  );
  const [canvasCollapsed, setCanvasCollapsed] = useState(() =>
    readFlag(CANVAS_COLLAPSED_KEY),
  );
  const restoreOutline = () => setOutlineCollapsed(false);
  const restoreCanvas = () => setCanvasCollapsed(false);
  const [pendingAsk, setPendingAsk] = useState<{ nodeId: string; nonce: number } | null>(null);
  const [canvasInView, setCanvasInView] = useState(false);

  const articleRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const mobileOutlineRef = useRef<HTMLDetailsElement | null>(null);
  const resizingCanvasRef = useRef(false);
  const lessonQueryRef = useRef<string | null>(null);

  const { selectionAction, dismissSelection, clearSelection } = useLessonSelection(
    articleRef,
    selectedLesson,
  );
  const [annotationDraft, setAnnotationDraft] = useState<{
    lessonId: string;
    text: string;
    note: string;
    left: number;
    top: number;
  } | null>(null);

  const {
    detailLoading,
    detailError,
    exercisesLoading,
    exercisesError,
    exercisesUnavailable,
    retryDetail,
    retryExercises,
  } = useCourseLessonLoader({
    item,
    lesson: selectedLesson,
    moduleIndex: selectedModuleIndex,
    lessonIndex: selectedLessonIndex,
    canLazyLoad,
    loaded: selectedLoaded,
    hasExercises: selectedHasExercises,
  });

  const lessonHighlights = selectedLesson?.highlights;
  const lessonHighlightColors = selectedLesson?.highlightColors;
  const highlightEntries = useMemo<readonly HighlightMark[]>(() => {
    if (!lessonHighlights || lessonHighlights.length === 0) return EMPTY_HIGHLIGHTS;
    return lessonHighlights.map((text) => {
      const raw = lessonHighlightColors?.[text];
      return { text, color: isHighlightColor(raw) ? raw : DEFAULT_HIGHLIGHT_COLOR };
    });
  }, [lessonHighlights, lessonHighlightColors]);
  const lessonAnnotations = selectedLesson?.annotations;
  const annotationEntries = useMemo<readonly AnnotationMark[]>(() => {
    if (!lessonAnnotations || lessonAnnotations.length === 0) return EMPTY_ANNOTATIONS;
    let number = 0;
    return lessonAnnotations.map((entry) => {
      const note = entry.note.trim();
      if (note) number += 1;
      return { text: entry.text, note, number: note ? number : null };
    });
  }, [lessonAnnotations]);

  const applyAnnotation = useCallback(
    (lessonId: string, text: string, note: string | null) => {
      updateItem(
        item.id,
        (current) => {
          if (current.type !== 'course') return current;
          return {
            ...current,
            modules: current.modules.map((module) => ({
              ...module,
              lessons: module.lessons.map((lesson) => {
                if (lesson.id !== lessonId) return lesson;
                const existing = lesson.annotations ?? [];
                const index = existing.findIndex((entry) => entry.text === text);
                let next: LessonAnnotation[];
                if (note === null) {
                  if (index < 0) return lesson;
                  next = existing.filter((entry) => entry.text !== text);
                } else if (index >= 0) {
                  next = existing.map((entry) =>
                    entry.text === text ? { ...entry, note } : entry,
                  );
                } else {
                  next = [...existing, { id: uid('annotation'), text, note }];
                }
                const updated: CourseLesson = { ...lesson };
                if (next.length > 0) updated.annotations = next;
                else delete updated.annotations;
                return updated;
              }),
            })),
          };
        },
        { recordHistory: true },
      );
    },
    [item.id, updateItem],
  );
  const removeAnnotationByText = useCallback(
    (text: string) => {
      if (!selectedLessonId) return;
      applyAnnotation(selectedLessonId, text, null);
    },
    [applyAnnotation, selectedLessonId],
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(CANVAS_WIDTH_KEY, String(canvasWidth));
    } catch {
      // The canvas width is a preference; ignore blocked storage.
    }
  }, [canvasWidth]);

  useEffect(() => {
    writeFlag(OUTLINE_COLLAPSED_KEY, outlineCollapsed);
  }, [outlineCollapsed]);

  useEffect(() => {
    writeFlag(CANVAS_COLLAPSED_KEY, canvasCollapsed);
  }, [canvasCollapsed]);

  const startCanvasResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    resizingCanvasRef.current = true;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const resizeCanvas = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!resizingCanvasRef.current || !gridRef.current) return;
    const bounds = gridRef.current.getBoundingClientRect();
    setCanvasWidth(bounds.right - event.clientX);
  };

  const stopCanvasResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    resizingCanvasRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleCanvasResizeKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 64 : 24;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setCanvasWidth(canvasWidth + step);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setCanvasWidth(canvasWidth - step);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setCanvasWidth(CANVAS_DEFAULT_WIDTH);
    }
  };

  const selectLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    setAnnotationDraft(null);
    dismissSelection();
    if (mobileOutlineRef.current) mobileOutlineRef.current.open = false;
    window.setTimeout(() => scrollElementIntoView(articleRef.current, 'start'), 0);
  };

  useEffect(() => {
    if (item.knowledgeTree) return;
    updateItem(item.id, (current) =>
      current.type === 'course' && !current.knowledgeTree
        ? { ...current, knowledgeTree: createKnowledgeTree(current.title) }
        : current,
    );
  }, [item.id, item.knowledgeTree, updateItem]);

  useEffect(() => {
    const requested = searchParams.get('lesson');
    if (!requested) {
      lessonQueryRef.current = null;
      return;
    }
    if (lessonQueryRef.current === requested) return;
    lessonQueryRef.current = requested;
    if (requested === selectedLessonId) return;
    if (!item.modules.some((module) => module.lessons.some((lesson) => lesson.id === requested))) {
      return;
    }
    setSelectedLessonId(requested);
  }, [item.modules, searchParams, selectedLessonId]);

  useEffect(() => {
    if (!selectedLesson || !selectedLoaded) return;
    const section = searchParams.get('section');
    const kind = searchParams.get('kind');
    const blockIndex = searchParams.get('index');
    const hasLessonQuery = Boolean(searchParams.get('lesson'));
    if (section === null && kind === null) {
      if (hasLessonQuery) navigate(`/learn/${item.id}`, { replace: true });
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      const root = articleRef.current;
      if (root) {
        const blockSelector =
          section !== null && kind
            ? `[data-source-section="${section}"][data-source-kind="${kind}"]${
                blockIndex !== null ? `[data-source-index="${blockIndex}"]` : ''
              }`
            : '';
        const sectionSelector = section !== null ? `[data-source-section-index="${section}"]` : '';
        const target =
          (blockSelector ? root.querySelector(blockSelector) : null) ??
          (sectionSelector ? root.querySelector(sectionSelector) : null);
        scrollElementIntoView(target, 'center');
      }
      navigate(`/learn/${item.id}`, { replace: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [item.id, navigate, searchParams, selectedLesson, selectedLoaded]);

  // On narrow layouts the knowledge tree sits below the article; observe it so
  // the floating shortcut can switch between "Knowledge tree" and "Back to lesson".
  useEffect(() => {
    if (canvasCollapsed) {
      setCanvasInView(false);
      return;
    }
    const node = canvasRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (entry) setCanvasInView(entry.isIntersecting);
      },
      { threshold: 0.35 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [selectedLessonId, canvasCollapsed]);

  // Ctrl+Z / Cmd+Z undoes the last manual edit to the knowledge tree or lesson
  // highlights. Native undo inside inputs and contentEditable stays untouched.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
      if (event.key.toLowerCase() !== 'z') return;
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          target.isContentEditable ||
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT'
        ) {
          return;
        }
      }
      if (!canUndoItemEdit(item.id)) return;
      event.preventDefault();
      undoItemEdit(item.id);
      clearSelection();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canUndoItemEdit, clearSelection, item.id, undoItemEdit]);

  const generateMoreExercises = async () => {
    if (
      !selectedLesson ||
      selectedModuleIndex < 0 ||
      selectedLessonIndex < 0 ||
      !selectedLesson.exercises?.length
    ) {
      return;
    }
    const previousQuestions = selectedLesson.exercises.map((exercise) => exercise.question);
    const set = await generateLessonExercises(
      item,
      selectedModuleIndex,
      selectedLessonIndex,
      item.language ?? language,
      undefined,
      { count: 3, previousQuestions },
    );
    const lessonId = selectedLesson.id;
    updateItem(item.id, (current) => {
      if (current.type !== 'course') return current;
      return {
        ...current,
        modules: current.modules.map((module) => ({
          ...module,
          lessons: module.lessons.map((lesson) => {
            if (lesson.id !== lessonId) return lesson;
            const existing = lesson.exercises ?? [];
            const seen = new Set(
              existing.map((exercise) => exercise.question.trim().toLowerCase()),
            );
            const additions = set.exercises.filter((exercise) => {
              const key = exercise.question.trim().toLowerCase();
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            });
            return {
              ...lesson,
              exercises: [...existing, ...additions],
              followUpQuestions:
                set.followUpQuestions.length > 0
                  ? set.followUpQuestions
                  : lesson.followUpQuestions,
            };
          }),
        })),
      };
    });
  };

  if (!selectedLesson) {
    return (
      <div className="soft-card rounded-3xl p-8 text-center">
        <p className="text-sm text-slate-300">{t('This course has no lessons yet.')}</p>
      </div>
    );
  }

  const renderOutline = (
    <CourseOutline
      item={item}
      doneSet={doneSet}
      selectedLessonId={selectedLesson.id}
      onSelect={selectLesson}
    />
  );

  const addSelectedToTree = (attachTo: 'current' | 'root') => {
    if (!selectionAction || !selectedLesson) return;
    const baseTree = item.knowledgeTree ?? createKnowledgeTree(item.title);
    const parentId = attachTo === 'root' ? baseTree.rootId : baseTree.activeNodeId;
    const source = createKnowledgeNode({
      role: 'source',
      content: selectionAction.text,
      parentId,
      sourceAnchor: selectionAction.anchor,
    });
    const { tree: nextTree } = addKnowledgeNode(baseTree, parentId, source);
    updateItem(
      item.id,
      (current) =>
        current.type === 'course' ? { ...current, knowledgeTree: nextTree } : current,
      { recordHistory: true },
    );
    clearSelection();
    notify(t('Added to knowledge tree'));
  };

  const askSelectedText = () => {
    if (!selectionAction || !selectedLesson) return;
    const baseTree = item.knowledgeTree ?? createKnowledgeTree(item.title);
    const parentId = baseTree.activeNodeId;
    const source = createKnowledgeNode({
      role: 'source',
      content: selectionAction.text,
      parentId,
      sourceAnchor: selectionAction.anchor,
    });
    const first = addKnowledgeNode(baseTree, parentId, source);
    const question = createKnowledgeNode({
      role: 'question',
      content: t('Explain this excerpt: “{text}”', { text: selectionAction.text }),
      parentId: first.node.id,
    });
    const second = addKnowledgeNode(first.tree, first.node.id, question);
    updateItem(
      item.id,
      (current) =>
        current.type === 'course' ? { ...current, knowledgeTree: second.tree } : current,
      { recordHistory: true },
    );
    setPendingAsk((current) => ({ nodeId: second.node.id, nonce: (current?.nonce ?? 0) + 1 }));
    clearSelection();
  };

  const applyHighlight = (color: HighlightColor | null) => {
    if (!selectionAction || !selectedLesson) return;
    const text = selectionAction.text;
    const lessonId = selectedLesson.id;
    updateItem(
      item.id,
      (current) => {
        if (current.type !== 'course') return current;
        return {
          ...current,
          modules: current.modules.map((module) => ({
            ...module,
            lessons: module.lessons.map((lesson) => {
              if (lesson.id !== lessonId) return lesson;
              const existing = lesson.highlights ?? [];
              const wasHighlighted = existing.includes(text);
              const existingRaw = lesson.highlightColors?.[text];
              const existingColor = isHighlightColor(existingRaw)
                ? existingRaw
                : DEFAULT_HIGHLIGHT_COLOR;
              const shouldRemove = color === null || (wasHighlighted && existingColor === color);
              if (shouldRemove && !wasHighlighted) return lesson;

              const nextColors: Record<string, HighlightColor> = {
                ...(lesson.highlightColors ?? {}),
              };
              let nextHighlights: string[];
              if (shouldRemove) {
                nextHighlights = existing.filter((entry) => entry !== text);
                delete nextColors[text];
              } else {
                const target = color ?? DEFAULT_HIGHLIGHT_COLOR;
                nextHighlights = wasHighlighted ? existing : [...existing, text];
                nextColors[text] = target;
              }

              const updated: CourseLesson = { ...lesson, highlights: nextHighlights };
              if (Object.keys(nextColors).length > 0) {
                updated.highlightColors = nextColors;
              } else {
                delete updated.highlightColors;
              }
              return updated;
            }),
          })),
        };
      },
      { recordHistory: true },
    );
    clearSelection();
  };

  return (
    <>
      <div
        ref={gridRef}
        data-sidebar={outlineCollapsed ? 'closed' : 'open'}
        data-canvas={canvasCollapsed ? 'closed' : 'open'}
        className="course-workspace grid grid-cols-1 gap-4 xl:gap-4"
        style={{ '--canvas-width': `${canvasWidth}px` } as CSSProperties}
      >
        {/* Left: the full course outline, flush with the page edge and not boxed. */}
        {!outlineCollapsed ? (
          <aside className="hidden min-h-0 flex-col xl:sticky xl:top-20 xl:flex xl:h-[calc(100vh-5rem)]">
            <div className="flex items-center gap-3">
              <ProgressRing
                value={progress}
                size={64}
                stroke={6}
                label={t('{progress}% of course complete', { progress })}
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white">
                  {progress === 100 ? t('Course complete') : t('Course progress')}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {t('{done} of {total} lessons', { done, total })}
                </p>
              </div>
            </div>

            <div className="custom-scroll mt-5 min-h-0 flex-1 overflow-y-auto border-t border-[var(--line-subtle)] pt-4 pr-1">
              {renderOutline}
            </div>

            <button
              type="button"
              onClick={() => setOutlineCollapsed(true)}
              aria-label={t('Hide outline')}
              aria-expanded
              title={t('Hide outline')}
              className="focus-ring group absolute left-full top-4 z-30 hidden h-10 w-7 select-none items-center justify-center rounded-r-xl border border-l-0 border-[var(--line)] bg-[var(--surface-popover)] text-slate-400 shadow-[var(--elev-2)] transition hover:text-white xl:flex"
            >
              <ListTree
                className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5"
                strokeWidth={1.9}
              />
            </button>
          </aside>
        ) : null}

        {/* Mobile/tablet outline. */}
        <details
          ref={mobileOutlineRef}
          className="border-y border-[var(--line)] py-3 xl:hidden"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2 text-sm font-semibold text-white">
              <ListChecks className="h-4 w-4 text-brand-300" strokeWidth={1.9} />
              {t('Course outline')}
            </span>
            <span className="text-xs text-slate-400">
              {t('{done} of {total} lessons', { done, total })}
            </span>
          </summary>
          <div className="custom-scroll mt-4 max-h-[55vh] overflow-y-auto pr-1">
            {renderOutline}
          </div>
        </details>

        {/* Center: the lesson as the main article. */}
        <ReadingHighlightContext.Provider value={highlightEntries}>
          <ReadingAnnotationContext.Provider value={annotationEntries}>
            <AnnotationRemoveContext.Provider value={removeAnnotationByText}>
              <article
              ref={articleRef}
              className="reading-surface min-w-0 w-full max-w-[980px] scroll-mt-20 justify-self-center px-1 py-1 sm:px-3 lg:px-8"
            >
            {outlineCollapsed || canvasCollapsed ? (
              <div className="mb-4 flex select-none flex-wrap items-center gap-2">
                {outlineCollapsed ? (
                  <button
                    type="button"
                    onClick={restoreOutline}
                    className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-faint)] px-2.5 text-[11px] font-medium text-slate-300 transition hover:bg-[var(--surface-hover)] hover:text-white"
                  >
                    <ListTree className="h-3.5 w-3.5" strokeWidth={1.9} />
                    {t('Show outline')}
                  </button>
                ) : null}
                {canvasCollapsed ? (
                  <button
                    type="button"
                    onClick={restoreCanvas}
                    className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-faint)] px-2.5 text-[11px] font-medium text-slate-300 transition hover:bg-[var(--surface-hover)] hover:text-white"
                  >
                    <Network className="h-3.5 w-3.5" strokeWidth={1.9} />
                    {t('Show knowledge tree')}
                  </button>
                ) : null}
              </div>
            ) : null}
            {progress === 100 ? (
              <div className="mb-5 flex items-center gap-3 rounded-2xl border border-emerald-400/20 bg-gradient-to-r from-emerald-500/[0.13] to-teal-500/[0.04] p-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
                  <Trophy className="h-4 w-4" strokeWidth={1.9} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{t('Course complete')}</p>
                  <p className="mt-0.5 text-xs leading-5 text-slate-400">
                    {t(
                      'You have finished every lesson. Revisit any lesson whenever you want a refresher.',
                    )}
                  </p>
                </div>
              </div>
            ) : null}

            <header className="border-b border-[var(--line)] pb-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  {selectedModule ? (
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-300/80">
                      {selectedModule.title}
                    </p>
                  ) : null}
                  <h2 className="mt-1.5 font-display text-[30px] font-bold leading-[1.15] tracking-tight text-white sm:text-[40px]">
                    {selectedLesson.title}
                  </h2>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <span className="rounded-full border border-brand-400/20 bg-brand-500/10 px-2.5 py-1 font-medium text-brand-200">
                    {t('Lesson {current} of {total}', {
                      current: selectedIndex + 1,
                      total,
                    })}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.8} />
                    {t('{minutes} min', { minutes: selectedLesson.minutes })}
                  </span>
                </div>
              </div>
              <p
                data-source-section={0}
                data-source-kind="summary"
                data-source-index="0"
                className="mt-4 max-w-4xl text-[17px] leading-8 text-slate-300 sm:text-[18px]"
              >
                <RichText text={selectedLesson.summary} />
              </p>
            </header>

            {!selectedLoaded && canLazyLoad ? (
              detailLoading ? (
                <GenerationProgress
                  className="mt-6"
                  title={t('Writing this lesson...')}
                  description={t(
                    'The model is writing the full lesson article from the outline, including explanations, examples and a practice task.',
                  )}
                  tone="brand"
                  steps={[
                    t('Reading the lesson outline'),
                    t('Writing the lesson body'),
                    t('Adding sources and practice'),
                  ]}
                />
              ) : detailError ? (
                <div className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-100">
                    <AlertTriangle className="h-4 w-4" strokeWidth={1.9} />
                    {t('Could not generate this lesson')}
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-300">{detailError}</p>
                  <button
                    type="button"
                    onClick={retryDetail}
                    className="focus-ring mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-subtle)] px-4 text-sm font-medium text-slate-100 transition hover:bg-[var(--surface-hover)]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
                    {t('Try again')}
                  </button>
                </div>
              ) : null
            ) : (
              <LessonContent courseId={item.id} lesson={selectedLesson}>
                <div className="mt-5 space-y-3">
                  {selectedLesson.exercises && selectedLesson.exercises.length > 0 ? (
                    <LessonExercises
                      key={selectedLesson.id}
                      courseId={item.id}
                      lessonId={selectedLesson.id}
                      exercises={selectedLesson.exercises}
                      savedState={selectedLesson.exerciseState}
                      onGenerateMore={generateMoreExercises}
                    />
                  ) : exercisesLoading ? (
                    <GenerationProgress
                      title={t('Writing post-lesson exercises...')}
                      description={t(
                        "The model is generating a question set from this lesson's outline.",
                      )}
                      tone="amber"
                      steps={[
                        t('Reading the lesson outline'),
                        t('Writing questions and explanations'),
                      ]}
                    />
                  ) : exercisesError ? (
                    <div className="rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] p-4">
                      <div className="flex items-center gap-2 text-sm font-semibold text-amber-100">
                        <AlertTriangle className="h-4 w-4" strokeWidth={1.9} />
                        {t('Could not generate the exercises')}
                      </div>
                      <p className="mt-2 text-sm leading-6 text-slate-300">{exercisesError}</p>
                      <button
                        type="button"
                        onClick={retryExercises}
                        className="focus-ring mt-3 inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-subtle)] px-3.5 text-xs font-medium text-slate-100 transition hover:bg-[var(--surface-hover)]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
                        {t('Try again')}
                      </button>
                    </div>
                  ) : exercisesUnavailable ? (
                    <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface-faint)] px-4 py-3">
                      <p className="text-xs font-medium text-slate-300">
                        {t('No extra exercises yet')}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        {t("Connect a model to generate more from this lesson's outline.")}
                      </p>
                    </div>
                  ) : null}
                </div>

                <div className="mt-7 flex flex-col gap-2.5 border-t border-[var(--line-subtle)] pt-5 sm:flex-row">
                  {previousBeforeSelected ? (
                    <button
                      type="button"
                      onClick={() => selectLesson(previousBeforeSelected.id)}
                      className="btn-secondary focus-ring inline-flex h-12 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium sm:px-5"
                    >
                      <ArrowLeft className="h-4 w-4" strokeWidth={2} />
                      {t('Previous lesson')}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => toggleUnit(item.id, selectedLesson.id)}
                    className={cn(
                      'focus-ring inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition',
                      selectedDone
                        ? 'border border-emerald-400/25 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/15'
                        : 'btn-primary text-white',
                    )}
                  >
                    {selectedDone ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                        {t('Completed — click to undo')}
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" strokeWidth={2.2} />
                        {t('Mark lesson complete')}
                      </>
                    )}
                  </button>
                  {selectedDone && nextAfterSelected ? (
                    <button
                      type="button"
                      onClick={() => selectLesson(nextAfterSelected.id)}
                      className="focus-ring inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-5 text-sm font-medium text-slate-200 transition hover:bg-[var(--surface-hover)]"
                    >
                      {t('Next lesson')}
                      <ArrowRight className="h-4 w-4" strokeWidth={2} />
                    </button>
                  ) : null}
                </div>
              </LessonContent>
            )}
              </article>
            </AnnotationRemoveContext.Provider>
          </ReadingAnnotationContext.Provider>
        </ReadingHighlightContext.Provider>

        {/* Right: a persistent knowledge canvas; the tree is part of the course. */}
        {!canvasCollapsed ? (
          <div
            ref={canvasRef}
            className="relative min-h-[560px] scroll-mt-20 xl:sticky xl:top-20 xl:h-[calc(100vh-5rem)] xl:-mr-8"
          >
            <button
              type="button"
              onClick={() => setCanvasCollapsed(true)}
              aria-label={t('Hide knowledge tree')}
              aria-expanded
              title={t('Hide knowledge tree')}
              className="focus-ring group absolute right-full top-4 z-30 hidden h-10 w-7 select-none items-center justify-center rounded-l-xl border border-r-0 border-[var(--line)] bg-[var(--surface-popover)] text-slate-400 shadow-[var(--elev-2)] transition hover:text-white xl:flex"
            >
              <Network
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                strokeWidth={1.9}
              />
            </button>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label={t('Resize knowledge canvas')}
              aria-valuemin={CANVAS_MIN_WIDTH}
              aria-valuemax={CANVAS_MAX_WIDTH}
              aria-valuenow={canvasWidth}
              tabIndex={0}
              title={t('Resize knowledge canvas')}
              onKeyDown={handleCanvasResizeKeyDown}
              onPointerDown={startCanvasResize}
              onPointerMove={resizeCanvas}
              onPointerUp={stopCanvasResize}
              onPointerCancel={stopCanvasResize}
              className="focus-ring group absolute -left-3 top-0 z-20 hidden h-full w-6 cursor-col-resize touch-none select-none items-center justify-center rounded-xl xl:flex"
            >
              <span className="h-10 w-1 rounded-full bg-[var(--surface-active)] transition group-hover:bg-brand-400/50" />
            </div>
            <Suspense fallback={<CanvasFallback label={t('Preparing your learning space...')} />}>
              <KnowledgeCanvas
                course={item}
                pendingAsk={pendingAsk}
                readerLessonId={selectedLesson?.id}
              />
            </Suspense>
          </div>
        ) : null}
      </div>

      {/* When a panel is collapsed its handle moves to the browser edge so it
          can restore the panel; while expanded the handle lives on the panel. */}
      {outlineCollapsed ? (
        <button
          type="button"
          onClick={() => setOutlineCollapsed(false)}
          aria-label={t('Show outline')}
          aria-expanded={false}
          title={t('Show outline')}
          className="focus-ring group fixed left-0 top-24 z-40 hidden h-10 w-7 select-none items-center justify-center rounded-r-xl border border-l-0 border-[var(--line)] bg-[var(--surface-popover)] text-brand-300 shadow-[var(--elev-2)] transition hover:text-brand-200 xl:flex"
        >
          <ListTree
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
            strokeWidth={1.9}
          />
        </button>
      ) : null}
      {canvasCollapsed ? (
        <button
          type="button"
          onClick={() => setCanvasCollapsed(false)}
          aria-label={t('Show knowledge tree')}
          aria-expanded={false}
          title={t('Show knowledge tree')}
          className="focus-ring group fixed right-0 top-24 z-40 hidden h-10 w-7 select-none items-center justify-center rounded-l-xl border border-r-0 border-[var(--line)] bg-[var(--surface-popover)] text-brand-300 shadow-[var(--elev-2)] transition hover:text-brand-200 xl:flex"
        >
          <Network
            className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5"
            strokeWidth={1.9}
          />
        </button>
      ) : null}

      {!canvasCollapsed ? (
        <button
          type="button"
          onClick={() =>
            canvasInView
              ? scrollElementIntoView(articleRef.current, 'start')
              : scrollElementIntoView(canvasRef.current, 'start')
          }
          aria-label={canvasInView ? t('Back to lesson') : t('Jump to knowledge tree')}
          title={canvasInView ? t('Back to lesson') : t('Jump to knowledge tree')}
          className="focus-ring fixed bottom-5 right-5 z-30 inline-flex h-11 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface-popover)] px-4 text-xs font-medium text-slate-200 shadow-[var(--elev-2)] transition hover:border-brand-400/30 hover:text-white xl:hidden"
        >
          {canvasInView ? (
            <BookOpen className="h-4 w-4" strokeWidth={1.9} />
          ) : (
            <Sprout className="h-4 w-4" strokeWidth={1.9} />
          )}
          {canvasInView ? t('Back to lesson') : t('Knowledge tree')}
        </button>
      ) : null}

      {selectionAction ? (
        <LessonSelectionToolbar
          selection={selectionAction}
          highlightColor={
            selectedLesson.highlights?.includes(selectionAction.text)
              ? isHighlightColor(selectedLesson.highlightColors?.[selectionAction.text])
                ? selectedLesson.highlightColors![selectionAction.text]
                : DEFAULT_HIGHLIGHT_COLOR
              : null
          }
          annotation={
            selectedLesson.annotations?.find((entry) => entry.text === selectionAction.text) ??
            null
          }
          onAttachCurrent={() => addSelectedToTree('current')}
          onAttachRoot={() => addSelectedToTree('root')}
          onAsk={askSelectedText}
          onHighlight={applyHighlight}
          onAnnotate={() => {
            const existingAnnotation =
              selectedLesson.annotations?.find((entry) => entry.text === selectionAction.text) ??
              null;
            setAnnotationDraft({
              lessonId: selectedLesson.id,
              text: selectionAction.text,
              note: existingAnnotation?.note ?? '',
              left: selectionAction.left,
              top: selectionAction.top,
            });
          }}
        />
      ) : null}

      {annotationDraft && selectedLesson.id === annotationDraft.lessonId ? (
        <AnnotationNotePopover
          key={`${annotationDraft.text}|${annotationDraft.left}|${annotationDraft.top}`}
          text={annotationDraft.text}
          initialNote={annotationDraft.note}
          existing={Boolean(
            selectedLesson.annotations?.some((entry) => entry.text === annotationDraft.text),
          )}
          left={annotationDraft.left}
          top={annotationDraft.top}
          onSave={(note) => {
            applyAnnotation(annotationDraft.lessonId, annotationDraft.text, note.trim());
            setAnnotationDraft(null);
            clearSelection();
          }}
          onRemove={() => {
            applyAnnotation(annotationDraft.lessonId, annotationDraft.text, null);
            setAnnotationDraft(null);
            clearSelection();
          }}
          onCancel={() => setAnnotationDraft(null)}
        />
      ) : null}
    </>
  );
}
