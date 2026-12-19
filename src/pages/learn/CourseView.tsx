import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  CornerDownRight,
  ExternalLink,
  Highlighter,
  ListChecks,
  Loader2,
  RefreshCw,
  Sparkles,
  Sprout,
  Target,
  Trophy,
} from 'lucide-react';
import { CourseOutline } from '../../components/CourseOutline';
import { KnowledgeCanvas } from '../../components/KnowledgeCanvas';
import { LessonExercises } from '../../components/LessonExercises';
import { ProgressRing } from '../../components/Progress';
import { ReadingHighlightContext, RichText } from '../../components/RichText';
import { useApp } from '../../context/AppContext';
import {
  LlmClientError,
  describeLlmError,
  generateLessonDetail,
  generateLessonExercises,
} from '../../engine/llm';
import {
  addKnowledgeNode,
  createKnowledgeNode,
  createKnowledgeTree,
  setKnowledgeActive,
} from '../../lib/knowledgeTree';
import { cn, isLessonLoaded } from '../../lib/utils';
import type { CourseItem, CourseLesson, KnowledgeSourceAnchor } from '../../types';

export function CourseView({ item }: { item: CourseItem }) {
  const { toggleUnit, updateItem, language, t, notify } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const allLessons = item.modules.flatMap((module) => module.lessons);
  const doneSet = new Set(item.progress.completedLessonIds);
  const total = allLessons.length;
  const done = allLessons.filter((lesson) => doneSet.has(lesson.id)).length;
  const progress = total === 0 ? 0 : Math.round((done / total) * 100);
  const nextLesson = allLessons.find((lesson) => !doneSet.has(lesson.id));

  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(() => {
    const requested = searchParams.get('lesson');
    if (requested && allLessons.some((lesson) => lesson.id === requested)) return requested;
    return nextLesson?.id ?? allLessons[0]?.id ?? null;
  });
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailRetryTick, setDetailRetryTick] = useState(0);
  const [exercisesLoading, setExercisesLoading] = useState(false);
  const [exercisesError, setExercisesError] = useState<string | null>(null);
  const [exercisesUnavailable, setExercisesUnavailable] = useState(false);
  const [exercisesRetryTick, setExercisesRetryTick] = useState(0);
  const articleRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const resizingCanvasRef = useRef(false);
  const lessonQueryRef = useRef<string | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(520);
  const [selectionAction, setSelectionAction] = useState<{
    text: string;
    left: number;
    top: number;
    anchor: KnowledgeSourceAnchor;
  } | null>(null);
  const [pendingAsk, setPendingAsk] = useState<{ nodeId: string; nonce: number } | null>(null);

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
  const canLazyLoad = item.packId === 'llm';
  const nextAfterSelected =
    selectedIndex >= 0 && selectedIndex < allLessons.length - 1
      ? allLessons[selectedIndex + 1]
      : undefined;

  const selectLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    setSelectionAction(null);
    window.setTimeout(() => {
      articleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
  };

  const startCanvasResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    resizingCanvasRef.current = true;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const resizeCanvas = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!resizingCanvasRef.current || !gridRef.current) return;
    const bounds = gridRef.current.getBoundingClientRect();
    setCanvasWidth(Math.min(640, Math.max(360, bounds.right - event.clientX)));
  };

  const stopCanvasResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    resizingCanvasRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  useEffect(() => {
    const article = articleRef.current;
    if (!article || !selectedLesson) return;
    let frame = 0;

    const hide = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      setSelectionAction(null);
    };

    const update = () => {
      frame = 0;
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
        setSelectionAction(null);
        return;
      }
      const range = selection.getRangeAt(0);
      if (!article.contains(range.commonAncestorContainer)) {
        setSelectionAction(null);
        return;
      }
      const text = selection.toString().replace(/\s+/g, ' ').trim();
      if (text.length < 2) {
        setSelectionAction(null);
        return;
      }
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setSelectionAction(null);
        return;
      }
      const startElement =
        range.startContainer.nodeType === Node.ELEMENT_NODE
          ? (range.startContainer as Element)
          : range.startContainer.parentElement;
      const block = startElement?.closest<HTMLElement>('[data-source-kind]');
      const sectionElement = startElement?.closest<HTMLElement>('[data-source-section-index]');
      const sectionIndex = block?.dataset.sourceSection ?? sectionElement?.dataset.sourceSectionIndex;
      const anchor: KnowledgeSourceAnchor = {
        lessonId: selectedLesson.id,
        lessonTitle: selectedLesson.title,
        ...(sectionIndex !== undefined ? { sectionIndex: Number(sectionIndex) } : {}),
        ...(block?.dataset.sourceKind ? { blockKind: block.dataset.sourceKind } : {}),
        ...(block?.dataset.sourceIndex ? { blockIndex: block.dataset.sourceIndex } : {}),
        quote: text.slice(0, 800),
      };
      setSelectionAction({
        text: text.slice(0, 800),
        left: Math.min(Math.max(rect.left + rect.width / 2, 80), window.innerWidth - 80),
        top: Math.max(72, rect.top - 10),
        anchor,
      });
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    document.addEventListener('selectionchange', schedule);
    article.addEventListener('pointerup', schedule);
    article.addEventListener('keyup', schedule);
    window.addEventListener('resize', hide);
    window.addEventListener('scroll', hide, true);

    return () => {
      document.removeEventListener('selectionchange', schedule);
      article.removeEventListener('pointerup', schedule);
      article.removeEventListener('keyup', schedule);
      window.removeEventListener('resize', hide);
      window.removeEventListener('scroll', hide, true);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [selectedLessonId]);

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
        target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      navigate(`/learn/${item.id}`, { replace: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [item.id, navigate, searchParams, selectedLesson, selectedLoaded]);

  // Load only the selected lesson's body when the learner opens it.
  useEffect(() => {
    if (
      !selectedLesson ||
      selectedLoaded ||
      !canLazyLoad ||
      selectedModuleIndex < 0 ||
      selectedLessonIndex < 0
    ) {
      setDetailLoading(false);
      setDetailError(null);
      return;
    }

    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError(null);

    generateLessonDetail(
      item,
      selectedModuleIndex,
      selectedLessonIndex,
      item.language ?? language,
      controller.signal,
    )
      .then((detail) => {
        if (controller.signal.aborted) return;
        updateItem(item.id, (current) => {
          if (current.type !== 'course') return current;
          return {
            ...current,
            modules: current.modules.map((module, moduleIndex) =>
              moduleIndex !== selectedModuleIndex
                ? module
                : {
                    ...module,
                    lessons: module.lessons.map((lesson, lessonIndex) =>
                      lessonIndex !== selectedLessonIndex
                        ? lesson
                        : {
                            ...lesson,
                            paragraphs: detail.paragraphs,
                            sections: detail.sections ?? lesson.sections,
                            sources: detail.sources ?? lesson.sources,
                            practice: detail.practice,
                            detailLoaded: true,
                          },
                    ),
                  },
            ),
          };
        });
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setDetailError(describeLlmError(caught, language));
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });

    return () => controller.abort();
    // One request per opened lesson (or explicit retry), not per progress update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedLessonId,
    selectedLoaded,
    item.id,
    canLazyLoad,
    selectedModuleIndex,
    selectedLessonIndex,
    detailRetryTick,
  ]);

  // The exercise set is generated from the outline, in parallel with the body.
  // It is shared across LLM courses and local curated courses when an LLM is configured.
  useEffect(() => {
    if (
      !selectedLesson ||
      selectedModuleIndex < 0 ||
      selectedLessonIndex < 0 ||
      selectedHasExercises
    ) {
      setExercisesLoading(false);
      setExercisesError(null);
      setExercisesUnavailable(false);
      return;
    }

    const controller = new AbortController();
    setExercisesLoading(true);
    setExercisesError(null);
    setExercisesUnavailable(false);

    generateLessonExercises(
      item,
      selectedModuleIndex,
      selectedLessonIndex,
      item.language ?? language,
      controller.signal,
    )
      .then((set) => {
        if (controller.signal.aborted) return;
        updateItem(item.id, (current) => {
          if (current.type !== 'course') return current;
          return {
            ...current,
            modules: current.modules.map((module, moduleIndex) =>
              moduleIndex !== selectedModuleIndex
                ? module
                : {
                    ...module,
                    lessons: module.lessons.map((lesson, lessonIndex) =>
                      lessonIndex !== selectedLessonIndex
                        ? lesson
                        : {
                            ...lesson,
                            exercises: set.exercises,
                            followUpQuestions:
                              set.followUpQuestions.length > 0
                                ? set.followUpQuestions
                                : lesson.followUpQuestions,
                          },
                    ),
                  },
            ),
          };
        });
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        if (caught instanceof LlmClientError && caught.code === 'llm_not_configured') {
          setExercisesUnavailable(true);
        } else {
          setExercisesError(describeLlmError(caught, language));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setExercisesLoading(false);
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    item.id,
    selectedLessonId,
    selectedHasExercises,
    selectedModuleIndex,
    selectedLessonIndex,
    exercisesRetryTick,
  ]);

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
    updateItem(item.id, (current) => {
      if (current.type !== 'course') return current;
      return {
        ...current,
        modules: current.modules.map((module, moduleIndex) =>
          moduleIndex !== selectedModuleIndex
            ? module
            : {
                ...module,
                lessons: module.lessons.map((lesson, lessonIndex) => {
                  if (lessonIndex !== selectedLessonIndex) return lesson;
                  const existing = lesson.exercises ?? [];
                  const seen = new Set(existing.map((exercise) => exercise.question.trim().toLowerCase()));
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
              },
        ),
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
    updateItem(item.id, (current) =>
      current.type === 'course' ? { ...current, knowledgeTree: nextTree } : current,
    );
    setSelectionAction(null);
    window.getSelection()?.removeAllRanges();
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
    updateItem(item.id, (current) =>
      current.type === 'course' ? { ...current, knowledgeTree: second.tree } : current,
    );
    setPendingAsk((current) => ({ nodeId: second.node.id, nonce: (current?.nonce ?? 0) + 1 }));
    setSelectionAction(null);
    window.getSelection()?.removeAllRanges();
  };

  const highlightSelectedText = () => {
    if (!selectionAction || !selectedLesson) return;
    const text = selectionAction.text;
    updateItem(item.id, (current) => {
      if (current.type !== 'course') return current;
      return {
        ...current,
        modules: current.modules.map((module, moduleIndex) =>
          moduleIndex !== selectedModuleIndex
            ? module
            : {
                ...module,
                lessons: module.lessons.map((lesson, lessonIndex) =>
                  lessonIndex !== selectedLessonIndex
                    ? lesson
                    : {
                        ...lesson,
                        highlights: lesson.highlights?.includes(text)
                          ? lesson.highlights.filter((entry) => entry !== text)
                          : [...(lesson.highlights ?? []), text],
                      },
                ),
              },
        ),
      };
    });
    setSelectionAction(null);
    window.getSelection()?.removeAllRanges();
  };

  return (
    <>
      <div
        ref={gridRef}
        className="course-workspace grid grid-cols-1 gap-4 xl:gap-6"
        style={{ '--canvas-width': `${canvasWidth}px` } as CSSProperties}
      >
      {/* Left: the full course outline, flush with the page edge and not boxed. */}
      <aside className="hidden min-h-0 flex-col overflow-hidden xl:sticky xl:top-20 xl:flex xl:h-[calc(100vh-5rem)]">
        <div className="flex items-center gap-3">
          <ProgressRing
            value={progress}
            size={64}
            stroke={6}
            label={t('{progress}% of course complete', { progress })}
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white">
              {progress === 100 ? t('Course complete') : t('Course progress')}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              {t('{done} of {total} lessons', { done, total })}
            </p>
          </div>
        </div>

        <div className="custom-scroll mt-5 min-h-0 flex-1 overflow-y-auto border-t border-white/[0.06] pt-4 pr-1">
          {renderOutline}
        </div>
      </aside>

      {/* Mobile/tablet outline. */}
      <details className="border-y border-white/[0.08] py-3 xl:hidden">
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
      <ReadingHighlightContext.Provider value={selectedLesson.highlights ?? []}>
      <article
        ref={articleRef}
        className="reading-surface min-w-0 w-full max-w-[980px] scroll-mt-20 justify-self-center px-1 py-1 sm:px-3 lg:px-8"
      >
        {progress === 100 ? (
          <div className="mb-5 flex items-center gap-3 rounded-2xl border border-emerald-400/20 bg-gradient-to-r from-emerald-500/[0.13] to-teal-500/[0.04] p-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Trophy className="h-4 w-4" strokeWidth={1.9} />
            </span>
            <div>
              <p className="text-sm font-semibold text-white">{t('Course complete')}</p>
              <p className="mt-0.5 text-xs leading-5 text-slate-400">
                {t('You have finished every lesson. Revisit any lesson whenever you want a refresher.')}
              </p>
            </div>
          </div>
        ) : null}

        <header className="border-b border-white/[0.08] pb-6">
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
                {t('Lesson {current} of {total}', { current: selectedIndex + 1, total })}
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
            <div
              className="mt-6 rounded-2xl border border-brand-400/20 bg-brand-500/[0.06] p-5 sm:p-6"
              role="status"
              aria-live="polite"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-brand-400/20 bg-brand-500/10 text-brand-200">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">
                    {t('Writing this lesson...')}
                  </p>
                  <p className="mt-0.5 text-xs leading-5 text-slate-400">
                    {t('The model is writing the full lesson article from the outline, including explanations, examples and a practice task.')}
                  </p>
                </div>
              </div>
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                <div className="relative h-full w-full overflow-hidden">
                  <div className="animate-progress-slide absolute inset-y-0 left-0 w-1/3 rounded-full bg-gradient-to-r from-brand-400 via-fuchsia-400 to-accent-400" />
                </div>
              </div>
              <div className="mt-5 space-y-2.5" aria-hidden="true">
                <div className="h-3 w-full animate-pulse rounded-full bg-white/[0.06]" />
                <div className="h-3 w-11/12 animate-pulse rounded-full bg-white/[0.05]" />
                <div className="h-3 w-4/5 animate-pulse rounded-full bg-white/[0.04]" />
                <div className="h-3 w-10/12 animate-pulse rounded-full bg-white/[0.035]" />
              </div>
            </div>
          ) : detailError ? (
            <div className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-100">
                <AlertTriangle className="h-4 w-4" strokeWidth={1.9} />
                {t('Could not generate this lesson')}
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-300">{detailError}</p>
              <button
                type="button"
                onClick={() => setDetailRetryTick((value) => value + 1)}
                className="focus-ring mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-sm font-medium text-slate-100 transition hover:bg-white/[0.08]"
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
                {t('Try again')}
              </button>
            </div>
          ) : null
        ) : (
          <>
            {selectedLesson.sections && selectedLesson.sections.length > 0 ? (
              <div className="mt-8 space-y-10">
                {selectedLesson.sections.map((section, index) => (
                  <section
                    key={`${selectedLesson.id}-section-${index}`}
                    data-source-section-index={index}
                    className={cn(index > 0 && 'border-t border-white/[0.07] pt-9')}
                  >
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-[11px] font-semibold tracking-[0.18em] text-brand-300/60">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <h3 className="font-display text-[22px] font-bold leading-snug tracking-tight text-white sm:text-[26px]">
                        <RichText text={section.heading} />
                      </h3>
                    </div>
                    <div className="mt-4 space-y-5 text-[16px] leading-8 text-slate-300 sm:text-[16.5px]">
                      {section.paragraphs.map((paragraph, paragraphIndex) => (
                        <p
                          key={paragraphIndex}
                          data-source-section={index}
                          data-source-kind="paragraph"
                          data-source-index={paragraphIndex}
                        >
                          <RichText text={paragraph} />
                        </p>
                      ))}
                    </div>
                    {section.steps && section.steps.length > 0 ? (
                      <ol className="mt-5 space-y-3">
                        {section.steps.map((step, stepIndex) => (
                          <li
                            key={stepIndex}
                            data-source-section={index}
                            data-source-kind="step"
                            data-source-index={stepIndex}
                            className="flex gap-3 text-[15.5px] leading-7 text-slate-300"
                          >
                            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/[0.12] text-[11px] font-semibold text-slate-300">
                              {stepIndex + 1}
                            </span>
                            <span className="min-w-0">
                              <RichText text={step} />
                            </span>
                          </li>
                        ))}
                      </ol>
                    ) : null}
                    {section.bullets && section.bullets.length > 0 ? (
                      <ul className="mt-4 list-disc space-y-2.5 pl-6 text-[15.5px] leading-7 text-slate-300 marker:text-brand-300/70">
                        {section.bullets.map((bullet, bulletIndex) => (
                          <li
                            key={bulletIndex}
                            data-source-section={index}
                            data-source-kind="bullet"
                            data-source-index={bulletIndex}
                          >
                            <RichText text={bullet} />
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {section.keyTerms && section.keyTerms.length > 0 ? (
                      <dl className="mt-5 grid gap-2.5 sm:grid-cols-2">
                        {section.keyTerms.map((entry, termIndex) => (
                          <div
                            key={termIndex}
                            data-source-section={index}
                            data-source-kind="term"
                            data-source-index={termIndex}
                            className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5"
                          >
                            <dt className="text-[13px] font-semibold text-slate-100">{entry.term}</dt>
                            <dd className="mt-1 text-[13px] leading-6 text-slate-400">
                              <RichText text={entry.definition} />
                            </dd>
                          </div>
                        ))}
                      </dl>
                    ) : null}
                    {section.table ? (
                      <div className="mt-5">
                        {section.table.caption ? (
                          <p className="mb-2 text-[12px] font-medium text-slate-500">
                            <RichText text={section.table.caption} />
                          </p>
                        ) : null}
                        <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
                          <table className="w-full min-w-[480px] border-collapse text-left text-[14px] leading-6 text-slate-300">
                            <thead>
                              <tr>
                                {section.table.columns.map((column, columnIndex) => (
                                  <th
                                    key={columnIndex}
                                    scope="col"
                                    className="border-b border-white/[0.08] bg-white/[0.035] px-3.5 py-2.5 text-[12px] font-semibold text-slate-400"
                                  >
                                    <RichText text={column} />
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {section.table.rows.map((row, rowIndex) => (
                                <tr
                                  key={rowIndex}
                                  className="border-b border-white/[0.06] last:border-b-0"
                                >
                                  {row.map((cell, cellIndex) => (
                                    <td
                                      key={cellIndex}
                                      data-source-section={index}
                                      data-source-kind="table"
                                      data-source-index={`${rowIndex}:${cellIndex}`}
                                      className="px-3.5 py-2.5 align-top"
                                    >
                                      <RichText text={cell} />
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ) : null}
                    {section.quote ? (
                      <blockquote
                        data-source-section={index}
                        data-source-kind="quote"
                        data-source-index="0"
                        className="reading-quote mt-5"
                      >
                        <p className="text-[15.5px] leading-7 text-slate-300">
                          <RichText text={section.quote.text} />
                        </p>
                        {section.quote.source ? (
                          <footer className="mt-2 text-[12px] text-slate-500">
                            — <RichText text={section.quote.source} />
                          </footer>
                        ) : null}
                      </blockquote>
                    ) : null}
                    {section.figure ? (
                      <figure
                        data-source-section={index}
                        data-source-kind="figure"
                        data-source-index="0"
                        className="mt-5"
                      >
                        <img
                          src={section.figure.url}
                          alt={section.figure.alt}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="max-h-[420px] w-full rounded-xl border border-white/[0.08] bg-white/[0.02] object-contain"
                        />
                        {section.figure.caption ? (
                          <figcaption className="mt-2 text-center text-[12px] leading-5 text-slate-500">
                            <RichText text={section.figure.caption} />
                          </figcaption>
                        ) : null}
                      </figure>
                    ) : null}
                    {section.callout ? (
                      <aside
                        data-source-section={index}
                        data-source-kind="callout"
                        data-source-index="0"
                        className={cn(
                          'reading-callout mt-5',
                          section.callout.tone === 'warning'
                            ? 'reading-callout-warning'
                            : section.callout.tone === 'insight'
                              ? 'reading-callout-insight'
                              : 'reading-callout-tip',
                        )}
                      >
                        <p className="text-[13px] font-semibold text-slate-100">
                          <RichText text={section.callout.title} />
                        </p>
                        <p className="mt-1.5 text-[14px] leading-6 text-slate-400">
                          <RichText text={section.callout.body} />
                        </p>
                      </aside>
                    ) : null}
                    {section.code ? (
                      <div
                        data-source-section={index}
                        data-source-kind="code"
                        data-source-index="0"
                        className="mt-5 overflow-hidden rounded-2xl border border-white/[0.08] bg-[var(--surface-code-2)]"
                      >
                        <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-2.5 text-[11px] text-slate-500">
                          <span className="font-medium text-slate-400">{section.code.label}</span>
                          <span className="font-mono uppercase tracking-[0.12em]">
                            {section.code.language}
                          </span>
                        </div>
                        <pre className="custom-scroll overflow-x-auto p-4 text-[13px] leading-6 text-slate-200">
                          <code>{section.code.code}</code>
                        </pre>
                      </div>
                    ) : null}
                  </section>
                ))}
              </div>
            ) : (
              <div
                data-source-section-index={0}
                className="mt-8 space-y-5 text-[16px] leading-8 text-slate-300 sm:text-[16.5px]"
              >
                {selectedLesson.paragraphs.map((paragraph, index) => (
                  <p
                    key={index}
                    data-source-section={0}
                    data-source-kind="paragraph"
                    data-source-index={index}
                  >
                    <RichText text={paragraph} />
                  </p>
                ))}
              </div>
            )}

            {selectedLesson.sources && selectedLesson.sources.length > 0 ? (
              <section className="mt-10 border-t border-white/[0.07] pt-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                    {t('Sources')}
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    {t('Public references retrieved while this lesson was generated.')}
                  </p>
                </div>
                <ul className="mt-3 space-y-3">
                  {selectedLesson.sources.map((source) => {
                    let host = '';
                    try {
                      host = new URL(source.url).hostname.replace(/^www\./, '');
                    } catch {
                      host = '';
                    }
                    return (
                      <li key={source.url}>
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noreferrer"
                            className="focus-ring group inline-flex items-baseline gap-1.5 text-sm font-medium text-slate-300 underline decoration-white/20 underline-offset-4 transition hover:text-white hover:decoration-white/60"
                          >
                            {source.title}
                            <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.8} />
                          </a>
                          {host ? (
                            <span className="text-[10px] tracking-wide text-slate-600">{host}</span>
                          ) : null}
                        </div>
                        {source.description ? (
                          <p className="line-clamp-2 mt-1 max-w-4xl text-xs leading-5 text-slate-500">
                            {source.description}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            <div
              data-source-section={0}
              data-source-kind="practice"
              data-source-index="0"
              className="mt-8 rounded-2xl border border-brand-400/20 bg-brand-500/[0.07] p-5"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-brand-100">
                <Target className="h-4 w-4" strokeWidth={1.9} />
                {t('Practice task')}
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                <RichText text={selectedLesson.practice} />
              </p>
            </div>

            <div className="mt-5 space-y-3">
              {selectedLesson.exercises && selectedLesson.exercises.length > 0 ? (
                <LessonExercises
                  key={selectedLesson.id}
                  lessonId={selectedLesson.id}
                  exercises={selectedLesson.exercises}
                  onGenerateMore={generateMoreExercises}
                />
              ) : exercisesLoading ? (
                <div
                  className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4"
                  role="status"
                  aria-live="polite"
                >
                  <div className="flex items-center gap-2.5 text-sm font-medium text-slate-200">
                    <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                    {t('Writing post-lesson exercises...')}
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-slate-500">
                    {t("The model is generating a question set from this lesson's outline.")}
                  </p>
                  <div className="mt-4 space-y-2" aria-hidden="true">
                    <div className="h-3 w-4/5 animate-pulse rounded-full bg-white/[0.05]" />
                    <div className="h-9 w-full animate-pulse rounded-xl bg-white/[0.035]" />
                    <div className="h-9 w-full animate-pulse rounded-xl bg-white/[0.03]" />
                  </div>
                </div>
              ) : exercisesError ? (
                <div className="rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-100">
                    <AlertTriangle className="h-4 w-4" strokeWidth={1.9} />
                    {t('Could not generate the exercises')}
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-300">{exercisesError}</p>
                  <button
                    type="button"
                    onClick={() => setExercisesRetryTick((value) => value + 1)}
                    className="focus-ring mt-3 inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-xs font-medium text-slate-100 transition hover:bg-white/[0.08]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
                    {t('Try again')}
                  </button>
                </div>
              ) : exercisesUnavailable ? (
                <div className="rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.02] px-4 py-3">
                  <p className="text-xs font-medium text-slate-300">
                    {t('No extra exercises yet')}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    {t("Connect a model to generate more from this lesson's outline.")}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="mt-7 flex flex-col gap-2.5 border-t border-white/[0.06] pt-5 sm:flex-row">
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
                  className="focus-ring inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-5 text-sm font-medium text-slate-200 transition hover:bg-white/[0.06]"
                >
                  {t('Next lesson')}
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </button>
              ) : null}
            </div>
          </>
        )}
      </article>
      </ReadingHighlightContext.Provider>

      {/* Right: a persistent knowledge canvas; the tree is part of the course. */}
      <div
        ref={canvasRef}
        className="relative min-h-[560px] scroll-mt-20 xl:sticky xl:top-20 xl:h-[calc(100vh-5rem)]"
      >
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={t('Resize knowledge canvas')}
          aria-valuemin={360}
          aria-valuemax={640}
          aria-valuenow={Math.round(canvasWidth)}
          title={t('Resize knowledge canvas')}
          onPointerDown={startCanvasResize}
          onPointerMove={resizeCanvas}
          onPointerUp={stopCanvasResize}
          onPointerCancel={stopCanvasResize}
          className="group absolute -left-3 top-0 z-20 hidden h-full w-6 cursor-col-resize touch-none select-none items-center justify-center xl:flex"
        >
          <span className="h-10 w-1 rounded-full bg-white/10 transition group-hover:bg-brand-400/50" />
        </div>
        <KnowledgeCanvas
          course={item}
          pendingAsk={pendingAsk}
          readerLessonId={selectedLesson?.id}
        />
      </div>
      </div>
      <button
        type="button"
        onClick={() => canvasRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        aria-label={t('Jump to knowledge tree')}
        title={t('Jump to knowledge tree')}
        className="focus-ring fixed bottom-5 right-5 z-30 inline-flex h-11 items-center gap-2 rounded-full border border-white/10 bg-[var(--surface-popover)] px-4 text-xs font-medium text-slate-200 shadow-[0_14px_36px_-18px_rgb(0_0_0/0.55)] transition hover:border-brand-400/30 hover:text-white xl:hidden"
      >
        <Sprout className="h-4 w-4" strokeWidth={1.9} />
        {t('Knowledge tree')}
      </button>
      {selectionAction ? (
        <div
          style={{ left: selectionAction.left, top: selectionAction.top }}
          className="fixed z-50 flex -translate-x-1/2 -translate-y-full items-center gap-0.5 rounded-lg border border-white/10 bg-[var(--surface-popover)] px-1.5 py-1 shadow-[0_10px_24px_-14px_rgb(0_0_0/0.45)]"
        >
          <button
            type="button"
            onPointerDown={(event) => event.preventDefault()}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => addSelectedToTree('current')}
            aria-label={t('Add under current node')}
            title={t('Add under current node')}
            className="focus-ring grid h-7 w-7 place-items-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-slate-100"
          >
            <CornerDownRight className="h-3.5 w-3.5" strokeWidth={1.9} />
          </button>
          <button
            type="button"
            onPointerDown={(event) => event.preventDefault()}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => addSelectedToTree('root')}
            aria-label={t('Add under course root')}
            title={t('Add under course root')}
            className="focus-ring grid h-7 w-7 place-items-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-slate-100"
          >
            <Sprout className="h-3.5 w-3.5" strokeWidth={1.9} />
          </button>
          <span className="mx-0.5 h-4 w-px bg-white/10" aria-hidden="true" />
          <button
            type="button"
            onPointerDown={(event) => event.preventDefault()}
            onMouseDown={(event) => event.preventDefault()}
            onClick={askSelectedText}
            aria-label={t('Ask AI')}
            title={t('Ask AI')}
            className="focus-ring grid h-7 w-7 place-items-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-slate-100"
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.9} />
          </button>
          <span className="mx-0.5 h-4 w-px bg-white/10" aria-hidden="true" />
          <button
            type="button"
            onPointerDown={(event) => event.preventDefault()}
            onMouseDown={(event) => event.preventDefault()}
            onClick={highlightSelectedText}
            aria-label={
              selectedLesson.highlights?.includes(selectionAction.text)
                ? t('Remove highlight')
                : t('Highlight')
            }
            title={
              selectedLesson.highlights?.includes(selectionAction.text)
                ? t('Remove highlight')
                : t('Highlight')
            }
            className="focus-ring grid h-7 w-7 place-items-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-slate-100"
          >
            <Highlighter className="h-3.5 w-3.5" strokeWidth={1.9} />
          </button>
        </div>
      ) : null}
    </>
  );
}
