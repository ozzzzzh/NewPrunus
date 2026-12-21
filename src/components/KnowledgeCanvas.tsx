import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  ChevronsDownUp,
  ChevronsUpDown,
  Loader2,
  Map as MapIcon,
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
import { KnowledgeChainView } from '../components/KnowledgeChainView';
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
import { buildKnowledgeFlow, clampNodeSize } from '../lib/knowledgeLayout';
import {
  addKnowledgeNode,
  createKnowledgeNode,
  createKnowledgeTree,
  deleteKnowledgeSubtree,
  getKnowledgeDescendantIds,
  getKnowledgePath,
  getVisibleKnowledgeIds,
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
  KnowledgeNodeSize,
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
  className = '',
}: {
  course: CourseItem;
  pendingAsk?: { nodeId: string; nonce: number } | null;
  /** Currently open lesson in the reader; fallback context when a branch has no source anchor. */
  readerLessonId?: string;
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
  const [collapseMemory, setCollapseMemory] = useState<{ courseId: string; ids: string[] } | null>(
    null,
  );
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
    (updater: (current: KnowledgeTree) => KnowledgeTree, recordHistory = false) => {
      if (!course) return;
      updateItem(
        course.id,
        (current) => {
          if (current.type !== 'course') return current;
          return {
            ...current,
            knowledgeTree: updater(current.knowledgeTree ?? createKnowledgeTree(current.title)),
          };
        },
        { recordHistory },
      );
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
    updateItem(
      course.id,
      (current) =>
        current.type === 'course' ? { ...current, knowledgeTree: nextTree } : current,
      { recordHistory: true },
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
      updateTree((current) => setKnowledgeMarker(current, nodeId, marker), true),
    [updateTree],
  );
  const handleContent = useCallback(
    (nodeId: string, content: string) =>
      updateTree((current) => updateKnowledgeNode(current, nodeId, { content }), true),
    [updateTree],
  );
  const handleDelete = useCallback((nodeId: string) => setPendingDelete(nodeId), []);
  const handleResizeNode = useCallback(
    (nodeId: string, size: KnowledgeNodeSize) => {
      const clamped = clampNodeSize(size);
      updateTree((current) => {
        const node = current.nodes[nodeId];
        if (!node || node.compact) return current;
        return {
          ...current,
          nodes: { ...current.nodes, [nodeId]: { ...node, size: clamped } },
        };
      }, true);
    },
    [updateTree],
  );
  const handleCompact = useCallback(
    (nodeId: string, compact: boolean) => {
      updateTree((current) => {
        const node = current.nodes[nodeId];
        if (!node || Boolean(node.compact) === compact) return current;
        if (compact && editingNodeId === nodeId) return current;
        const nextNode = { ...node };
        if (compact) nextNode.compact = true;
        else delete nextNode.compact;
        return { ...current, nodes: { ...current.nodes, [nodeId]: nextNode } };
      }, true);
    },
    [editingNodeId, updateTree],
  );
  const canRestoreCollapse = Boolean(
    collapseMemory && collapseMemory.courseId === course.id && collapseMemory.ids.length > 0,
  );
  const handleToggleCollapseOthers = useCallback(() => {
    if (!tree) return;
    if (collapseMemory && collapseMemory.courseId === course.id && collapseMemory.ids.length > 0) {
      const restoreIds = new Set(collapseMemory.ids);
      updateTree((current) => {
        let changed = false;
        const nodes = { ...current.nodes };
        for (const id of restoreIds) {
          const node = nodes[id];
          if (node?.compact) {
            const copy = { ...node };
            delete copy.compact;
            nodes[id] = copy;
            changed = true;
          }
        }
        return changed ? { ...current, nodes } : current;
      }, true);
      setCollapseMemory(null);
      return;
    }

    const targetId = tree.activeNodeId;
    const visibleIds = getVisibleKnowledgeIds(tree);
    const toCollapse: string[] = [];
    for (const id of visibleIds) {
      const node = tree.nodes[id];
      if (!node || id === targetId || id === editingNodeId || node.compact) continue;
      toCollapse.push(id);
    }
    const targetCompact = Boolean(tree.nodes[targetId]?.compact);
    if (toCollapse.length === 0 && !targetCompact) return;

    updateTree((current) => {
      let changed = false;
      const nodes = { ...current.nodes };
      for (const id of toCollapse) {
        const node = nodes[id];
        if (node && !node.compact) {
          nodes[id] = { ...node, compact: true };
          changed = true;
        }
      }
      const targetNode = nodes[targetId];
      if (targetNode?.compact) {
        const copy = { ...targetNode };
        delete copy.compact;
        nodes[targetId] = copy;
        changed = true;
      }
      return changed ? { ...current, nodes } : current;
    }, true);
    setCollapseMemory(toCollapse.length > 0 ? { courseId: course.id, ids: toCollapse } : null);
  }, [collapseMemory, course.id, editingNodeId, tree, updateTree]);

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
        updateItem(
          course.id,
          (current) => {
            if (current.type !== 'course') return current;
            const latest = current.knowledgeTree ?? treeSnapshot;
            if (!latest.nodes[nodeId]) return current;
            const { tree: nextTree } = addKnowledgeNode(latest, nodeId, answer);
            return { ...current, knowledgeTree: nextTree };
          },
          { recordHistory: true },
        );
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
              onResize: handleResizeNode,
              onCompact: handleCompact,
            },
            focusPath: null,
            editRequest,
          })
        : { nodes: [] as KnowledgeFlowNode[], edges: [] as Edge[] },
    [
      activePathIds,
      course,
      editRequest,
      handleActivate,
      handleCompact,
      handleContent,
      handleDelete,
      handleEditingChange,
      handleFocusChain,
      handleMarker,
      handleResizeNode,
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
    updateItem(
      course.id,
      (current) =>
        current.type === 'course' ? { ...current, knowledgeTree: nextTree } : current,
      { recordHistory: true },
    );
    setInput('');
    if (focusNodeId) setFocusNodeId(node.id);
    void askForNode(node.id, nextTree);
  };

  return (
    <div
      className={`knowledge-canvas-flush relative flex h-full min-h-[480px] flex-col overflow-hidden rounded-2xl border border-[var(--knowledge-border)] bg-[var(--knowledge-canvas-bg)] ${className}`}
    >
      {focusPath ? (
        <div className="flex shrink-0 items-center gap-2 border-b border-[var(--knowledge-border)] bg-[var(--surface-popover)] px-3 py-1.5 text-[11px] text-slate-500">
          <button
            type="button"
            onClick={() => setFocusNodeId(null)}
            className="focus-ring inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-400 transition hover:bg-[var(--surface-subtle)] hover:text-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('Back to full tree')}
          </button>
        </div>
      ) : null}

      <div className="relative min-h-0 flex-1">
        {focusPath ? (
          <div className="absolute inset-0 flex flex-col">
            <KnowledgeChainView nodes={focusPath} />
          </div>
        ) : (
          <>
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
            <button
              type="button"
              onClick={() => setShowMinimap((visible) => !visible)}
              aria-label={t('Minimap')}
              aria-pressed={showMinimap}
              title={t('Minimap')}
              className={cn(
                'focus-ring absolute top-3 z-10 grid h-8 w-8 place-items-center rounded-lg border border-[var(--line)] bg-[var(--surface-popover)] shadow-[var(--elev-1)] transition',
                showMinimap
                  ? 'right-[168px] bg-brand-500/15 text-brand-200'
                  : 'right-3 text-slate-500 hover:bg-[var(--surface-hover)] hover:text-slate-200',
              )}
            >
              <MapIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleToggleCollapseOthers}
              disabled={!tree}
              title={canRestoreCollapse ? t('Restore collapsed nodes') : t('Collapse other nodes')}
              aria-label={canRestoreCollapse ? t('Restore collapsed nodes') : t('Collapse other nodes')}
              aria-pressed={canRestoreCollapse}
              className="focus-ring absolute bottom-4 right-16 z-20 grid h-11 w-11 place-items-center rounded-full border border-[var(--knowledge-border)] bg-[var(--knowledge-card)] text-slate-500 shadow-[var(--elev-2)] transition hover:border-brand-400/40 hover:text-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {canRestoreCollapse ? (
                <ChevronsUpDown className="h-5 w-5" />
              ) : (
                <ChevronsDownUp className="h-5 w-5" />
              )}
            </button>
            <button
              type="button"
              title={t('New node')}
              aria-label={t('New node')}
              onClick={handleAddNode}
              className="focus-ring absolute bottom-4 right-4 z-20 grid h-11 w-11 place-items-center rounded-full border border-[var(--knowledge-border)] bg-[var(--knowledge-card)] text-slate-500 shadow-[var(--elev-2)] transition hover:border-brand-400/40 hover:text-brand-600 hover:shadow-[var(--elev-2)]"
            >
              <Plus className="h-5 w-5" />
            </button>
          </>
        )}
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
            className="min-h-[44px] max-h-[120px] min-w-0 flex-1 resize-none overflow-y-auto rounded-xl border border-[var(--line)] bg-[var(--surface-input)] px-3 py-2.5 text-sm leading-5 text-white outline-none focus:border-brand-400/60 focus:ring-4 focus:ring-brand-500/10 disabled:opacity-60"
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
        {loading ? (
          <div className="flex items-center gap-1.5 px-1 pt-1.5 text-[10px] text-slate-500">
            <Bot className="h-3 w-3 shrink-0" />
            <span className="ml-auto flex shrink-0 items-center gap-2">
              <span className="tabular-nums">
                {t('Thinking...')} {elapsed > 0 ? `${elapsed}s` : ''}
              </span>
              <button
                type="button"
                onClick={() => requestRef.current?.abort()}
                className="focus-ring rounded-md px-1.5 py-0.5 text-[10px] font-medium text-slate-400 transition hover:bg-[var(--surface-subtle)] hover:text-slate-200"
              >
                {t('Cancel')}
              </button>
            </span>
          </div>
        ) : null}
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
          if (pendingDelete)
            updateTree((current) => deleteKnowledgeSubtree(current, pendingDelete), true);
          setPendingDelete(null);
          notify(t('Subtree deleted'));
        }}
      />
    </div>
  );
});

export default KnowledgeCanvas;
