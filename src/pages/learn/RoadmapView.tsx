import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lightbulb,
  Loader2,
  Play,
  RefreshCw,
  Target,
  Trophy,
  Waypoints,
  X,
} from 'lucide-react';
import { ProgressRing } from '../../components/Progress';
import { RichText } from '../../components/RichText';
import { SideDrawer } from '../../components/SideDrawer';
import { useAppActions, useAppPreferences } from '../../context/AppContext';
import { describeLlmError, generateNodeDetail } from '../../engine/llm';
import { dedupeRequest } from '../../lib/requestRegistry';
import { cn, formatDuration, isNodeLoaded } from '../../lib/utils';
import { STAGE_ACCENTS } from '../../lib/visuals';
import type { RoadmapItem, RoadmapNode } from '../../types';

const NODE_W = 212;
const NODE_H = 100;
const COL_GAP = 60;
const ROW_GAP = 124;
const TOP = 94;
const PAD_X = 20;
const PAD_BOTTOM = 28;

interface NodePosition {
  x: number;
  y: number;
  stageIndex: number;
  rowIndex: number;
}

interface Edge {
  key: string;
  d: string;
  color: string;
  state: 'done' | 'active' | 'idle';
}

const mergedNodeDetails = new Set<string>();

export function RoadmapView({ item }: { item: RoadmapItem }) {
  const { toggleUnit, updateItem } = useAppActions();
  const { language, t } = useAppPreferences();
  const contentLanguage = item.language ?? language;
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<{ nodeId: string; message: string } | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const itemRef = useRef(item);
  itemRef.current = item;

  const doneSet = new Set(item.progress.completedNodeIds);
  const total = item.nodes.length;
  const done = item.nodes.filter((node) => doneSet.has(node.id)).length;
  const progress = total === 0 ? 0 : Math.round((done / total) * 100);
  const nextNode = item.nodes.find((node) => !doneSet.has(node.id));

  const stageNodes = item.stages.map((stage) =>
    item.nodes.filter((node) => node.stageId === stage.id),
  );
  const maxRows = Math.max(1, ...stageNodes.map((nodes) => nodes.length));
  const canvasWidth =
    PAD_X * 2 + item.stages.length * NODE_W + Math.max(0, item.stages.length - 1) * COL_GAP;
  const canvasHeight = TOP + (maxRows - 1) * ROW_GAP + NODE_H + PAD_BOTTOM;

  const positions = new Map<string, NodePosition>();
  stageNodes.forEach((nodes, stageIndex) => {
    nodes.forEach((node, rowIndex) => {
      positions.set(node.id, {
        x: PAD_X + stageIndex * (NODE_W + COL_GAP),
        y: TOP + rowIndex * ROW_GAP,
        stageIndex,
        rowIndex,
      });
    });
  });

  const edges: Edge[] = [];
  for (let stageIndex = 1; stageIndex < stageNodes.length; stageIndex += 1) {
    const previous = stageNodes[stageIndex - 1];
    const current = stageNodes[stageIndex];
    if (previous.length === 0) continue;
    current.forEach((node, rowIndex) => {
      const source = previous[Math.min(rowIndex, previous.length - 1)];
      const from = positions.get(source.id);
      const to = positions.get(node.id);
      if (!from || !to) return;

      const x1 = from.x + NODE_W;
      const y1 = from.y + NODE_H / 2;
      const x2 = to.x;
      const y2 = to.y + NODE_H / 2;
      const dx = (x2 - x1) * 0.5;
      const targetDone = doneSet.has(node.id);
      const sourceDone = doneSet.has(source.id);

      edges.push({
        key: `${source.id}->${node.id}`,
        d: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`,
        color: STAGE_ACCENTS[stageIndex % STAGE_ACCENTS.length],
        state: targetDone ? 'done' : sourceDone ? 'active' : 'idle',
      });
    });
  }

  const selectedNode: RoadmapNode | undefined = item.nodes.find(
    (node) => node.id === selectedNodeId,
  );
  const selectedIndex = selectedNode
    ? item.nodes.findIndex((node) => node.id === selectedNode.id)
    : -1;
  const selectedStage = selectedNode
    ? item.stages.find((stage) => stage.id === selectedNode.stageId)
    : undefined;
  const selectedStageIndex = selectedStage
    ? item.stages.findIndex((stage) => stage.id === selectedStage.id)
    : 0;
  const selectedAccent = STAGE_ACCENTS[selectedStageIndex % STAGE_ACCENTS.length];
  const selectedDone = selectedNode ? doneSet.has(selectedNode.id) : false;
  const selectedLoaded = selectedNode ? isNodeLoaded(selectedNode) : false;
  const canLazyLoad = item.packId === 'llm';
  const nextAfterSelected =
    selectedIndex >= 0 && selectedIndex < item.nodes.length - 1
      ? item.nodes[selectedIndex + 1]
      : undefined;

  const currentDetailError =
    detailError && detailError.nodeId === selectedNodeId ? detailError.message : null;
  const detailLoading =
    Boolean(selectedNode) && canLazyLoad && !selectedLoaded && currentDetailError === null;

  // Progressive generation: load a milestone's detail when its drawer is opened.
  // The request keeps running if the drawer closes, and results are merged by
  // node id, so switching milestones never wastes a completed generation.
  useEffect(() => {
    if (!selectedNodeId || selectedLoaded || !canLazyLoad) return;
    const currentItem = itemRef.current;
    const key = `node:${currentItem.id}:${selectedNodeId}:${contentLanguage}`;

    dedupeRequest(key, () => generateNodeDetail(currentItem, selectedNodeId, contentLanguage))
      .then((detail) => {
        if (mergedNodeDetails.has(key)) return;
        mergedNodeDetails.add(key);
        updateItem(currentItem.id, (current) => {
          if (current.type !== 'roadmap') return current;
          return {
            ...current,
            nodes: current.nodes.map((node) =>
              node.id !== selectedNodeId
                ? node
                : {
                    ...node,
                    why: detail.why,
                    practice: detail.practice,
                    resources: detail.resources,
                    detailLoaded: true,
                  },
            ),
          };
        });
      })
      .catch((caught) => {
        setDetailError({ nodeId: selectedNodeId, message: describeLlmError(caught, language) });
      });
  }, [selectedNodeId, selectedLoaded, canLazyLoad, contentLanguage, retryTick, updateItem, language]);

  return (
    <>
      <div className="soft-card mb-4 rounded-3xl p-6">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-4 sm:flex-nowrap">
            <ProgressRing
              value={progress}
              size={78}
              stroke={7}
              tone="sky"
              label={t('{progress}% of roadmap complete', { progress })}
            />
            <div>
              <p className="text-sm font-semibold text-white">
                {progress === 100 ? t('Roadmap complete') : t('Roadmap progress')}
              </p>
              <p className="mt-1 text-sm text-slate-400">
                {t('{done} of {total} milestones across {stages} stages', {
                  done,
                  total,
                  stages: item.stages.length,
                })}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-brand-400" />
                  {t('Completed')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full border border-brand-300 bg-brand-500/20" />
                  {t('Up next')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full border border-slate-600" />
                  {t('Not started')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" strokeWidth={1.8} />
                  ~{formatDuration(item.estimatedMinutes, language)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {nextNode ? (
              <button
                type="button"
                onClick={() => setSelectedNodeId(nextNode.id)}
                className="btn-primary focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white"
              >
                <Play className="h-4 w-4" strokeWidth={2} />
                {done > 0 ? t('Continue roadmap') : t('Start roadmap')}
              </button>
            ) : (
              <span className="inline-flex h-11 items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-4 text-sm font-medium text-emerald-200">
                <Trophy className="h-4 w-4" strokeWidth={1.9} />
                {t('All milestones complete')}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="soft-card overflow-hidden rounded-3xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Waypoints className="h-4 w-4 text-sky-300" strokeWidth={1.8} />
            {t('Click any milestone to see why it matters, a practice task and resources.')}
          </div>
          <span className="text-[11px] text-slate-500">
            {t('Scroll sideways to explore →')}
          </span>
        </div>

        <div
          className="custom-scroll overflow-x-auto p-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-400/60 sm:p-3"
          tabIndex={0}
          aria-label={t('Roadmap canvas, scroll horizontally to explore')}
          data-testid="roadmap-canvas"
        >
          <div
            className="relative"
            style={{ width: canvasWidth, height: canvasHeight }}
            role="group"
            aria-label={t('{title} roadmap', { title: item.title })}
          >
            <svg
              className="pointer-events-none absolute inset-0 z-0"
              width={canvasWidth}
              height={canvasHeight}
              viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
              aria-hidden="true"
            >
              {edges.map((edge) => (
                <path
                  key={edge.key}
                  d={edge.d}
                  fill="none"
                  stroke={edge.state === 'idle' ? 'var(--edge-idle)' : edge.color}
                  strokeWidth={edge.state === 'done' ? 2.2 : 1.8}
                  strokeOpacity={edge.state === 'done' ? 0.95 : edge.state === 'active' ? 0.6 : 0.55}
                  strokeLinecap="round"
                  strokeDasharray={
                    edge.state === 'idle' ? '5 7' : edge.state === 'active' ? '3 6' : undefined
                  }
                />
              ))}
            </svg>

            {item.stages.map((stage, stageIndex) => {
              const nodes = stageNodes[stageIndex];
              const stageDone = nodes.filter((node) => doneSet.has(node.id)).length;
              const accent = STAGE_ACCENTS[stageIndex % STAGE_ACCENTS.length];
              return (
                <div
                  key={stage.id}
                  className="absolute z-10"
                  style={{
                    left: PAD_X + stageIndex * (NODE_W + COL_GAP),
                    top: 14,
                    width: NODE_W,
                  }}
                >
                  <div
                    className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.16em]"
                    style={{ color: accent }}
                  >
                    <span>
                      {t('Stage {number}', {
                        number: String(stageIndex + 1).padStart(2, '0'),
                      })}
                    </span>
                    <span className="text-slate-500">
                      {stageDone}/{nodes.length}
                    </span>
                  </div>
                  <p
                    className="mt-1 line-clamp-1 text-[12.5px] font-semibold leading-snug text-slate-200"
                    title={stage.title}
                  >
                    {stage.title}
                  </p>
                </div>
              );
            })}

            {item.nodes.map((node) => {
              const position = positions.get(node.id);
              if (!position) return null;
              const accent = STAGE_ACCENTS[position.stageIndex % STAGE_ACCENTS.length];
              const isDone = doneSet.has(node.id);
              const isNext = nextNode?.id === node.id;

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  data-testid={`roadmap-node-${node.id}`}
                  aria-label={`${node.title}${isDone ? ` — ${t('completed')}` : isNext ? ` — ${t('up next')}` : ''}`}
                  className="focus-ring absolute z-10 rounded-2xl border p-3.5 text-left transition duration-200 hover:brightness-110"
                  style={{
                    left: position.x,
                    top: position.y,
                    width: NODE_W,
                    height: NODE_H,
                    borderColor: isDone
                      ? `color-mix(in srgb, ${accent} 60%, transparent)`
                      : isNext
                        ? `color-mix(in srgb, ${accent} 90%, transparent)`
                        : 'var(--node-border)',
                    backgroundColor: isDone
                      ? `color-mix(in srgb, ${accent} 11%, transparent)`
                      : isNext
                        ? `color-mix(in srgb, ${accent} 7%, transparent)`
                        : 'var(--node-bg)',
                    boxShadow: isNext ? `0 0 38px -12px ${accent}` : undefined,
                  }}
                >
                  <div className="flex h-full flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={cn(
                          'line-clamp-2 text-[13px] font-semibold leading-snug',
                          isDone ? 'text-slate-200' : 'text-slate-100',
                        )}
                      >
                        {node.title}
                      </span>
                      <span
                        className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border"
                        style={{
                          backgroundColor: isDone ? accent : 'transparent',
                          borderColor: isDone ? accent : isNext ? accent : 'var(--node-border)',
                        }}
                      >
                        {isDone ? (
                          <Check className="h-3 w-3 text-[#08101f]" strokeWidth={3} />
                        ) : isNext ? (
                          <span className="relative flex h-2 w-2">
                            <span
                              className="absolute -inset-1.5 rounded-full opacity-25"
                              style={{ backgroundColor: accent }}
                            />
                            <span
                              className="relative inline-flex h-2 w-2 rounded-full"
                              style={{ backgroundColor: accent }}
                            />
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-1 text-[11.5px] leading-4 text-slate-500">
                      {node.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <p className="mt-3 text-xs leading-5 text-slate-500">
        {t('Outlined a different order? Skip ahead whenever you are ready — completed milestones and edges update automatically.')}
      </p>

      <SideDrawer
        open={Boolean(selectedNode)}
        onClose={() => setSelectedNodeId(null)}
        ariaLabel={t('Milestone details')}
      >
        {selectedNode ? (
          <>
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/[0.06] bg-[var(--surface-drawer)] px-6 py-4 sm:px-8">
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
                <span className="rounded-full border border-sky-400/20 bg-sky-500/10 px-2.5 py-1 font-medium text-sky-200">
                  {t('Milestone {current} of {total}', {
                    current: selectedIndex + 1,
                    total,
                  })}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" strokeWidth={1.8} />
                  {t('{minutes} min', { minutes: selectedNode.minutes })}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNodeId(null)}
                aria-label={t('Close milestone')}
                className="focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-slate-400 transition hover:bg-white/[0.07] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-6 py-6 sm:px-8 sm:py-8">
              {selectedStage ? (
                <p
                  className="text-[11px] font-semibold uppercase tracking-[0.2em]"
                  style={{ color: selectedAccent }}
                >
                  {t('Stage {number}', { number: selectedStageIndex + 1 })} · {selectedStage.title}
                </p>
              ) : null}
              <h2 className="mt-2 font-display text-2xl font-bold leading-tight tracking-tight text-white sm:text-[28px]">
                {selectedNode.title}
              </h2>
              <p className="mt-3 text-base leading-7 text-slate-300">
                <RichText text={selectedNode.summary} />
              </p>

              {!selectedLoaded && canLazyLoad ? (
                detailLoading ? (
                  <div
                    className="mt-6 rounded-2xl border border-sky-400/20 bg-sky-500/[0.06] p-5 sm:p-6"
                    role="status"
                    aria-live="polite"
                  >
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-sky-400/20 bg-sky-500/10 text-sky-200">
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {t('Writing this milestone...')}
                        </p>
                        <p className="mt-0.5 text-xs leading-5 text-slate-400">
                          {t('The model is generating only this milestone\'s rationale, practice task and resources.')}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div className="relative h-full w-full overflow-hidden">
                        <div className="animate-progress-slide absolute inset-y-0 left-0 w-1/3 rounded-full bg-gradient-to-r from-sky-400 via-cyan-400 to-brand-400" />
                      </div>
                    </div>
                    <div className="mt-5 space-y-2.5" aria-hidden="true">
                      <div className="h-3 w-full animate-pulse rounded-full bg-white/[0.06]" />
                      <div className="h-3 w-11/12 animate-pulse rounded-full bg-white/[0.05]" />
                      <div className="h-3 w-4/5 animate-pulse rounded-full bg-white/[0.04]" />
                    </div>
                  </div>
                ) : detailError ? (
                  <div className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] p-5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-amber-100">
                      <AlertTriangle className="h-4 w-4" strokeWidth={1.9} />
                      {t('Could not generate this milestone')}
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-300">{currentDetailError}</p>
                    <button
                      type="button"
                      onClick={() => setRetryTick((value) => value + 1)}
                      className="focus-ring mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-sm font-medium text-slate-100 transition hover:bg-white/[0.08]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
                      {t('Try again')}
                    </button>
                  </div>
                ) : null
              ) : (
                <>
                  <div className="mt-6 rounded-2xl border border-sky-400/20 bg-sky-500/[0.06] p-5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-sky-100">
                      <Lightbulb className="h-4 w-4" strokeWidth={1.9} />
                      {t('Why it matters')}
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-300">
                      <RichText text={selectedNode.why} />
                    </p>
                  </div>

                  <div className="mt-4 rounded-2xl border border-brand-400/20 bg-brand-500/[0.07] p-5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-brand-100">
                      <Target className="h-4 w-4" strokeWidth={1.9} />
                      {t('Practice task')}
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-300">
                      <RichText text={selectedNode.practice} />
                    </p>
                  </div>

                  {selectedNode.resources.length > 0 ? (
                    <div className="mt-7">
                      <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                        <BookOpen className="h-4 w-4 text-slate-400" strokeWidth={1.9} />
                        {t('Go deeper')}
                      </h3>
                      <ul className="mt-3 space-y-2">
                        {selectedNode.resources.map((resource) => (
                          <li key={resource.url}>
                            <a
                              href={resource.url}
                              target="_blank"
                              rel="noreferrer"
                              className="focus-ring group flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3 text-sm text-slate-300 transition hover:border-brand-400/30 hover:bg-white/[0.04] hover:text-white"
                            >
                              <span>{resource.label}</span>
                              <ExternalLink
                                className="h-3.5 w-3.5 shrink-0 text-slate-500 transition group-hover:text-brand-300"
                                strokeWidth={1.9}
                              />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="mt-7 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 text-xs leading-5 text-slate-500">
                      <span className="font-medium text-slate-300">{t('Go deeper:')}</span>{' '}
                      {t('find the official documentation and one high-quality long-form resource for “{title}”, then keep the best link in your notes.', {
                        title: item.title,
                      })}
                    </div>
                  )}

                  <div className="mt-8 flex flex-col gap-2.5 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => toggleUnit(item.id, selectedNode.id)}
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
                          {t('Mark milestone complete')}
                        </>
                      )}
                    </button>
                    {selectedDone && nextAfterSelected ? (
                      <button
                        type="button"
                        onClick={() => setSelectedNodeId(nextAfterSelected.id)}
                        className="focus-ring inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-5 text-sm font-medium text-slate-200 transition hover:bg-white/[0.06]"
                      >
                        {t('Next milestone')}
                        <ArrowRight className="h-4 w-4" strokeWidth={2} />
                      </button>
                    ) : null}
                  </div>
                </>
              )}
            </div>
          </>
        ) : null}
      </SideDrawer>
    </>
  );
}
