import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Loader2,
  Map as MapIcon,
  Maximize2,
  PanelRightClose,
  Plus,
  Send,
} from 'lucide-react';
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  KnowledgeNodeCard,
  type KnowledgeFlowNode,
} from '../components/KnowledgeNodeCard';
import { useAppActions, useAppPreferences } from '../context/AppContext';
import {
  askLlmTutor,
  describeLlmError,
  refreshLlmStatus,
  type LlmStatus,
  type TutorMessage,
} from '../engine/llm';
import { buildKnowledgeFlow } from '../lib/knowledgeLayout';
import {
  addKnowledgeNode,
  createKnowledgeNode,
  createKnowledgeTree,
  deleteKnowledgeSubtree,
  getKnowledgeDescendantIds,
  getKnowledgePath,
  setKnowledgeActive,
  setKnowledgeCollapsed,
  setKnowledgeMarker,
  updateKnowledgeNode,
} from '../lib/knowledgeTree';
import { buildCourseTutorContext } from '../lib/tutorContext';
import { cn } from '../lib/utils';
import type {
  CourseItem,
  CourseLesson,
  CourseModule,
  KnowledgeNodeMarker,
  KnowledgeTree,
} from '../types';

const nodeTypes = { knowledge: KnowledgeNodeCard };

function findLessonForTree(
  course: CourseItem,
  tree: KnowledgeTree,
  nodeId: string,
  readerLessonId?: string,
): { lesson: CourseLesson; module: CourseModule } | null {
  const path = getKnowledgePath(tree, nodeId);
  const anchorLessonId = [...path]
    .reverse()
    .find((node) => node.sourceAnchor?.lessonId)?.sourceAnchor?.lessonId;
  const preferred = [anchorLessonId, readerLessonId, course.progress.currentLessonId]
    .filter((id): id is string => Boolean(id));
  for (const lessonId of preferred) {
    for (const module of course.modules) {
      const lesson = module.lessons.find((entry) => entry.id === lessonId);
      if (lesson) return { lesson, module };
    }
  }
  for (const module of course.modules) {
    if (module.lessons.length > 0) return { lesson: module.lessons[0], module };
  }
  return null;
}

function branchMessages(tree: KnowledgeTree, nodeId: string): TutorMessage[] {
  return getKnowledgePath(tree, nodeId)
    .filter((node) => node.role !== 'root')
    .map((node) => {
      const assistant = node.role === 'answer' || node.role === 'summary';
      if (assistant) return { role: 'assistant' as const, content: node.content };
      const prefix = node.sourceAnchor
        ? `Excerpt from ${node.sourceAnchor.lessonTitle ?? 'this lesson'}:\n`
        : '';
      return { role: 'user' as const, content: `${prefix}${node.content}` };
    });
}

export const KnowledgeCanvas = memo(function KnowledgeCanvas({
  course,
  pendingAsk,
  readerLessonId,
  onCollapse,
  className = '',
}: {
  course: CourseItem;
  pendingAsk?: { nodeId: string; nonce: number } | null;
  /** Currently open lesson in the reader; fallback context when a branch has no source anchor. */
  readerLessonId?: string;
  /** Collapses the right-hand canvas so the reader can use the full width. */
  onCollapse?: () => void;
  className?: string;
}) {
  const { updateItem, notify } = useAppActions();
  const { language, t } = useAppPreferences();
  const tree = course.knowledgeTree;
  const [status, setStatus] = useState<LlmStatus | null>(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [focusNodeId, setFocusNodeId] = useState<string | null>(null);
  const [editRequest, setEditRequest] = useState<{ nodeId: string; nonce: number } | null>(null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [showMinimap, setShowMinimap] = useState(false);
  const requestRef = useRef<AbortController | null>(null);
  const pendingAskKeyRef = useRef<string | null>(null);
  const flowRef = useRef<ReactFlowInstance<KnowledgeFlowNode, Edge> | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const unavailable = status !== null && !status.configured;

  useEffect(() => {
    // Shares the in-flight status probe with GeneratorCard instead of issuing
    // a separate request on every mount.
    refreshLlmStatus()
      .then(setStatus)
      .catch(() => setStatus({ configured: false, engine: 'local', model: null, provider: null }));
  }, []);

  useEffect(() => () => requestRef.current?.abort(), []);

  // Show how long the tutor has been thinking on long-running responses.
  useEffect(() => {
    if (!loading) {
      setElapsed(0);
      return;
    }
    const startedAt = Date.now();
    setElapsed(0);
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [loading]);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = `${Math.max(44, Math.min(input.scrollHeight, 120))}px`;
  }, [input]);

  useEffect(() => {
    if (!course || course.knowledgeTree) return;
    updateItem(course.id, (current) =>
      current.type === 'course' && !current.knowledgeTree
        ? { ...current, knowledgeTree: createKnowledgeTree(current.title) }
        : current,
    );
  }, [course, updateItem]);

  const updateTree = useCallback(
    (updater: (current: KnowledgeTree) => KnowledgeTree) => {
      if (!course) return;
      updateItem(course.id, (current) => {
        if (current.type !== 'course') return current;
        return {
          ...current,
          knowledgeTree: updater(current.knowledgeTree ?? createKnowledgeTree(current.title)),
        };
      });
    },
    [course, updateItem],
  );

  const handleActivate = useCallback(
    (nodeId: string) => {
      if (tree?.activeNodeId === nodeId) return;
      updateTree((current) => setKnowledgeActive(current, nodeId));
    },
    [tree?.activeNodeId, updateTree],
  );
  const handleEditingChange = useCallback((nodeId: string, editing: boolean) => {
    setEditingNodeId((current) => {
      if (editing) return nodeId;
      return current === nodeId ? null : current;
    });
  }, []);
  const handleFocusChain = useCallback(
    (nodeId: string) => {
      setFocusNodeId(nodeId);
      updateTree((current) => setKnowledgeActive(current, nodeId));
    },
    [updateTree],
  );
  const handleAddNode = useCallback(() => {
    if (!tree) return;
    const parentId = tree.activeNodeId;
    const note = createKnowledgeNode({
      role: 'note',
      content: t('New node'),
      parentId,
    });
    const { tree: nextTree, node } = addKnowledgeNode(tree, parentId, note);
    updateItem(course.id, (current) =>
      current.type === 'course' ? { ...current, knowledgeTree: nextTree } : current,
    );
    setEditRequest((current) => ({ nodeId: node.id, nonce: (current?.nonce ?? 0) + 1 }));
    setFocusNodeId((current) => (current ? node.id : current));
  }, [course.id, t, tree, updateItem]);
  const handleToggleCollapse = useCallback(
    (nodeId: string) =>
      updateTree((current) =>
        setKnowledgeCollapsed(current, nodeId, !current.nodes[nodeId]?.collapsed),
      ),
    [updateTree],
  );
  const handleMarker = useCallback(
    (nodeId: string, marker: KnowledgeNodeMarker | undefined) =>
      updateTree((current) => setKnowledgeMarker(current, nodeId, marker)),
    [updateTree],
  );
  const handleContent = useCallback(
    (nodeId: string, content: string) => updateTree((current) => updateKnowledgeNode(current, nodeId, { content })),
    [updateTree],
  );
  const handleDelete = useCallback((nodeId: string) => setPendingDelete(nodeId), []);

  const askForNode = useCallback(
    async (nodeId: string, treeSnapshot: KnowledgeTree) => {
      if (!course) return;
      if (status?.configured === false) {
        setError(t('Configure an external LLM to ask follow-up questions.'));
        return;
      }
      const found = findLessonForTree(course, treeSnapshot, nodeId, readerLessonId);
      if (!found) return;
      const messages = branchMessages(treeSnapshot, nodeId);
      if (messages.length === 0) return;
      requestRef.current?.abort();
      const controller = new AbortController();
      requestRef.current = controller;
      setLoading(true);
      setError('');
      try {
        const result = await askLlmTutor(
          messages,
          buildCourseTutorContext(course, found.lesson, found.module, language),
          controller.signal,
        );
        const answer = createKnowledgeNode({ role: 'answer', content: result.reply, parentId: nodeId });
        updateItem(course.id, (current) => {
          if (current.type !== 'course') return current;
          const latest = current.knowledgeTree ?? treeSnapshot;
          if (!latest.nodes[nodeId]) return current;
          const { tree: nextTree } = addKnowledgeNode(latest, nodeId, answer);
          return { ...current, knowledgeTree: nextTree };
        });
        setFocusNodeId((current) => (current ? answer.id : current));
      } catch (cause) {
        if (controller.signal.aborted) return;
        setError(describeLlmError(cause, language));
      } finally {
        if (requestRef.current === controller) {
          requestRef.current = null;
          setLoading(false);
        }
      }
    },
    [course, language, readerLessonId, status?.configured, t, updateItem],
  );

  useEffect(() => {
    if (!pendingAsk || !tree || !tree.nodes[pendingAsk.nodeId]) return;
    if (status?.configured !== true) return;
    const key = `${pendingAsk.nodeId}:${pendingAsk.nonce}`;
    if (pendingAskKeyRef.current === key) return;
    pendingAskKeyRef.current = key;
    if (tree.activeNodeId !== pendingAsk.nodeId) {
      updateTree((current) => setKnowledgeActive(current, pendingAsk.nodeId));
    }
    if (focusNodeId) setFocusNodeId(pendingAsk.nodeId);
    void askForNode(pendingAsk.nodeId, tree);
  }, [askForNode, focusNodeId, pendingAsk, status, tree, updateTree]);

  useEffect(() => {
    if (focusNodeId && tree && !tree.nodes[focusNodeId]) setFocusNodeId(null);
  }, [focusNodeId, tree]);

  const activePathIds = useMemo(
    () => new Set(tree ? getKnowledgePath(tree, tree.activeNodeId).map((node) => node.id) : []),
    [tree],
  );
  const focusPath = useMemo(
    () =>
      tree && focusNodeId && tree.nodes[focusNodeId]
        ? getKnowledgePath(tree, focusNodeId)
        : null,
    [focusNodeId, tree],
  );
  const focusPathLabel = useMemo(() => {
    if (!focusPath || !course) return '';
    return focusPath
      .map((node) => {
        const label = node.role === 'root' ? course.title : node.content;
        const compact = label.replace(/\s+/g, ' ').trim();
        return compact.length > 24 ? `${compact.slice(0, 24)}…` : compact;
      })
      .join(' → ');
  }, [course, focusPath]);
  const nodeCount = tree ? Object.keys(tree.nodes).length : 0;
  const flow = useMemo(
    () =>
      tree && course
        ? buildKnowledgeFlow({
            tree,
            courseId: course.id,
            activePathIds,
            handlers: {
              onActivate: handleActivate,
              onFocusChain: handleFocusChain,
              onToggleCollapse: handleToggleCollapse,
              onMarker: handleMarker,
              onContent: handleContent,
              onDelete: handleDelete,
              onEditingChange: handleEditingChange,
            },
            focusPath,
            editRequest,
          })
        : { nodes: [] as KnowledgeFlowNode[], edges: [] as Edge[] },
    [
      activePathIds,
      course,
      editRequest,
      focusPath,
      handleActivate,
      handleContent,
      handleDelete,
      handleEditingChange,
      handleFocusChain,
      handleMarker,
      handleToggleCollapse,
      tree,
    ],
  );

  useEffect(() => {
    const instance = flowRef.current;
    if (!instance) return;
    const frame = window.requestAnimationFrame(() => {
      instance.fitView({ padding: 0.18, duration: 300, maxZoom: 1 });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [flow.nodes.length]);

  const activeNode = tree?.nodes[tree.activeNodeId];
  const activeLabel = activeNode
    ? activeNode.role === 'root'
      ? course?.title ?? ''
      : activeNode.content
    : course?.title ?? '';
  const pendingNode = pendingDelete && tree ? tree.nodes[pendingDelete] : null;
  const pendingDeleteCount = pendingDelete && tree
    ? 1 + getKnowledgeDescendantIds(tree, pendingDelete).length
    : 0;

  const handleAsk = () => {
    const content = input.trim();
    if (!content || !course || loading || unavailable) return;
    const baseTree = tree ?? createKnowledgeTree(course.title);
    const question = createKnowledgeNode({
      role: 'question',
      content,
      parentId: baseTree.activeNodeId,
    });
    const { tree: nextTree, node } = addKnowledgeNode(baseTree, baseTree.activeNodeId, question);
    updateItem(course.id, (current) =>
      current.type === 'course' ? { ...current, knowledgeTree: nextTree } : current,
    );
    setInput('');
    if (focusNodeId) setFocusNodeId(node.id);
    void askForNode(node.id, nextTree);
  };

  return (
    <div
      className={`knowledge-canvas-flush relative flex h-full min-h-[480px] flex-col overflow-hidden rounded-2xl border border-[var(--knowledge-border)] bg-[var(--knowledge-canvas-bg)] ${className}`}
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-[var(--knowledge-border)] bg-[var(--surface-popover)] px-3 py-2 text-[11px] text-slate-500">
        <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-slate-400">
          <Maximize2 className="h-3.5 w-3.5" />
          {t('Knowledge tree')}
          <span className="rounded-full border border-[var(--knowledge-border)] px-1.5 py-0.5 text-[10px] font-normal text-slate-500">
            {nodeCount}
          </span>
        </span>
        {focusPath ? (
          <span className="min-w-0 flex-1 truncate text-slate-500" title={focusPathLabel}>
            {focusPathLabel}
          </span>
        ) : (
          <span className="min-w-0 flex-1" />
        )}
        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          {focusPath ? (
            <button
              type="button"
              onClick={() => setFocusNodeId(null)}
              className="focus-ring inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-400 transition hover:bg-white/5 hover:text-slate-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t('Back to full tree')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => tree && setFocusNodeId(tree.activeNodeId)}
              aria-label={t('Focused chain')}
              title={t('Focused chain')}
              className="focus-ring inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-400 transition hover:bg-white/5 hover:text-slate-100"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              {t('Focused chain')}
            </button>
          )}
          {onCollapse ? (
            <button
              type="button"
              onClick={onCollapse}
              aria-label={t('Hide knowledge tree')}
              title={t('Hide knowledge tree')}
              className="focus-ring grid h-7 w-7 place-items-center rounded-md text-slate-500 transition hover:bg-white/5 hover:text-slate-200"
            >
              <PanelRightClose className="h-3.5 w-3.5" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setShowMinimap((visible) => !visible)}
            aria-label={t('Minimap')}
            aria-pressed={showMinimap}
            title={t('Minimap')}
            className={cn(
              'focus-ring grid h-7 w-7 place-items-center rounded-md transition',
              showMinimap
                ? 'bg-brand-500/15 text-brand-200'
                : 'text-slate-500 hover:bg-white/5 hover:text-slate-200',
            )}
          >
            <MapIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <ReactFlow
          nodes={flow.nodes}
          edges={flow.edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.18, maxZoom: 1 }}
          zoomOnDoubleClick={false}
          zoomOnScroll={!editingNodeId}
          zoomOnPinch={!editingNodeId}
          panOnDrag={!editingNodeId}
          onInit={(instance) => {
            flowRef.current = instance;
          }}
          minZoom={0.2}
          maxZoom={1.8}
          proOptions={{ hideAttribution: true }}
          nodesDraggable={false}
          nodesConnectable={false}
          nodesFocusable
          edgesFocusable={false}
        >
          <Background color="var(--knowledge-grid)" gap={26} size={1} />
          <Controls showInteractive={false} />
          {showMinimap ? (
            <MiniMap
              position="top-right"
              pannable={!editingNodeId}
              zoomable={!editingNodeId}
              style={{ width: 140, height: 96 }}
              nodeColor={() => 'var(--color-brand-500)'}
              maskColor="rgba(0,0,0,0.16)"
            />
          ) : null}
        </ReactFlow>
        {!focusPath && nodeCount <= 1 ? (
          <div className="pointer-events-none absolute inset-x-0 top-6 z-10 flex justify-center px-6 text-center">
            <p className="max-w-xs rounded-full border border-[var(--knowledge-border)] bg-[var(--surface-popover)]/80 px-3 py-1.5 text-[11px] leading-5 text-slate-500 backdrop-blur-sm">
              {t('Attach a lesson excerpt to the root, or click + at the bottom right to add a note.')}
            </p>
          </div>
        ) : null}
        <button
          type="button"
          title={t('New node')}
          aria-label={t('New node')}
          onClick={handleAddNode}
          className="focus-ring absolute bottom-4 right-4 z-20 grid h-11 w-11 place-items-center rounded-full border border-[var(--knowledge-border)] bg-[var(--knowledge-card)] text-slate-500 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)] transition hover:border-brand-400/40 hover:text-brand-600 hover:shadow-[0_10px_26px_-12px_rgb(0_0_0/0.45)]"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          handleAsk();
        }}
        className="shrink-0 border-t border-[var(--knowledge-border)] bg-[var(--surface-popover)] p-2.5"
      >
        <div className="flex items-center gap-2">
          <textarea
            ref={inputRef}
            aria-label={t('Ask about this knowledge branch')}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                handleAsk();
              }
            }}
            rows={1}
            disabled={loading || unavailable}
            placeholder={
              unavailable
                ? t('Configure an external LLM to continue the conversation.')
                : t('Ask about this knowledge branch...')
            }
            className="min-h-[44px] max-h-[120px] min-w-0 flex-1 resize-none overflow-y-auto rounded-xl border border-white/10 bg-[var(--surface-input)] px-3 py-2.5 text-sm leading-5 text-white outline-none focus:border-brand-400/60 focus:ring-4 focus:ring-brand-500/10 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading || unavailable}
            aria-label={t('Send question')}
            className="btn-primary focus-ring grid h-10 w-10 shrink-0 place-items-center rounded-xl disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
        <div className="flex items-center gap-1.5 px-1 pt-1.5 text-[10px] text-slate-500">
          <Bot className="h-3 w-3 shrink-0" />
          <span className="truncate">
            {t('Replying under: {node}', { node: activeLabel.slice(0, 90) })}
          </span>
          {loading ? (
            <span className="ml-auto flex shrink-0 items-center gap-2">
              <span className="tabular-nums">
                {t('Thinking...')} {elapsed > 0 ? `${elapsed}s` : ''}
              </span>
              <button
                type="button"
                onClick={() => requestRef.current?.abort()}
                className="focus-ring rounded-md px-1.5 py-0.5 text-[10px] font-medium text-slate-400 transition hover:bg-white/5 hover:text-slate-200"
              >
                {t('Cancel')}
              </button>
            </span>
          ) : null}
        </div>
        {error ? (
          <p className="px-1 pt-1 text-[11px] text-rose-300" role="alert">
            {error}
          </p>
        ) : null}
      </form>

      <ConfirmDialog
        open={Boolean(pendingNode)}
        title={t('Delete this subtree?')}
        description={t('This removes {count} nodes, including the selected node and its descendants.', {
          count: pendingDeleteCount,
        })}
        confirmLabel={t('Delete')}
        cancelLabel={t('Cancel')}
        tone="danger"
        icon="trash"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) updateTree((current) => deleteKnowledgeSubtree(current, pendingDelete));
          setPendingDelete(null);
          notify(t('Subtree deleted'));
        }}
      />
    </div>
  );
});

export default KnowledgeCanvas;
