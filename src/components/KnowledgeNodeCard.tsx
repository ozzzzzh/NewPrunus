import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type SyntheticEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  Bold,
  BookOpen,
  Bot,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  Highlighter,
  Italic,
  Maximize2,
  MessageCircleQuestion,
  MoreHorizontal,
  Pencil,
  Quote,
  Sprout,
  StickyNote,
  Tag,
  Trash2,
  Underline,
} from 'lucide-react';
import {
  Handle,
  Position,
  useReactFlow,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { useAppPreferences } from '../context/AppContext';
import { clampNodeSize } from '../lib/knowledgeLayout';
import type {
  KnowledgeNodeMarker,
  KnowledgeNodeRole,
  KnowledgeNodeSize,
} from '../types';
import { MarkdownLite } from './MarkdownLite';

export interface KnowledgeNodeData extends Record<string, unknown> {
  node: import('../types').KnowledgeNode;
  courseId: string;
  active: boolean;
  hiddenChildCount: number;
  onActivate: (id: string) => void;
  onFocusChain: (id: string) => void;
  onToggleCollapse: (id: string) => void;
  /** Set by the canvas after "new node" so the fresh note opens directly in edit mode. */
  editSignal?: number;
  onMarker: (id: string, marker: KnowledgeNodeMarker | undefined) => void;
  onContent: (id: string, content: string) => void;
  onDelete: (id: string) => void;
  onEditingChange: (id: string, editing: boolean) => void;
  onResize: (id: string, size: KnowledgeNodeSize) => void;
  onCompact: (id: string, compact: boolean) => void;
}

export type KnowledgeFlowNode = Node<KnowledgeNodeData, 'knowledge'>;

const ROLE_ICON: Record<KnowledgeNodeRole, typeof Sprout> = {
  root: Sprout,
  source: Quote,
  question: MessageCircleQuestion,
  answer: Bot,
  note: StickyNote,
  summary: BookOpen,
};

const ROLE_LABEL: Record<KnowledgeNodeRole, string> = {
  root: 'Root',
  source: 'Excerpt',
  question: 'Question',
  answer: 'Answer',
  note: 'Note',
  summary: 'Summary',
};

const BLOCK_LABEL: Record<string, string> = {
  paragraph: 'Paragraph',
  step: 'Step',
  bullet: 'Bullet',
  term: 'Term',
  table: 'Table',
  quote: 'Quote',
  figure: 'Figure',
  callout: 'Callout',
  code: 'Code',
  summary: 'Summary',
  practice: 'Practice',
};

const MARKER_OPTIONS: Array<{
  value: KnowledgeNodeMarker;
  emoji: string;
  label: string;
}> = [
  { value: 'seed', emoji: '🌱', label: 'Seed' },
  { value: 'trunk', emoji: '🪵', label: 'Trunk' },
  { value: 'leaf', emoji: '🍃', label: 'Leaf' },
  { value: 'peach', emoji: '🍑', label: 'Peach' },
];

const MARKER_EMOJI: Record<KnowledgeNodeMarker, string> = {
  seed: '🌱',
  trunk: '🪵',
  leaf: '🍃',
  peach: '🍑',
};

// Delay single-click activation so the first click of a double click never
// re-renders the node before the browser can deliver its second click/dblclick.
let pendingActivation: number | null = null;
let pendingActivationNode: string | null = null;

function clearPendingActivation() {
  if (pendingActivation !== null) {
    window.clearTimeout(pendingActivation);
    pendingActivation = null;
  }
  pendingActivationNode = null;
}

export const KnowledgeNodeCard = memo(function KnowledgeNodeCard({
  data,
}: NodeProps<KnowledgeFlowNode>) {
  const { t } = useAppPreferences();
  const { getZoom } = useReactFlow();
  const { node, courseId, active, hiddenChildCount } = data;
  const Icon = ROLE_ICON[node.role];
  const [editing, setEditing] = useState(false);
  const [markerOpen, setMarkerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [selectionMenu, setSelectionMenu] = useState<{ left: number; top: number } | null>(null);
  const [isResizing, setIsResizing] = useState(false);
  const [liveSize, setLiveSize] = useState<KnowledgeNodeSize | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastClickRef = useRef(0);
  const skipBlurSaveRef = useRef(false);
  const editSignalRef = useRef<number | undefined>(undefined);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    width: number;
    height: number;
    pointerId: number;
  } | null>(null);
  const armedRef = useRef(false);
  const armTimerRef = useRef<number | null>(null);
  const liveSizeRef = useRef<KnowledgeNodeSize | null>(null);
  const RESIZE_ARM_MS = 300;
  const anchor = node.sourceAnchor;
  const sourceHref = useMemo(() => {
    if (!anchor) return '';
    const query = new URLSearchParams({ lesson: anchor.lessonId });
    if (anchor.sectionIndex !== undefined) query.set('section', String(anchor.sectionIndex));
    if (anchor.blockKind) query.set('kind', anchor.blockKind);
    if (anchor.blockIndex) query.set('index', anchor.blockIndex);
    return `/learn/${courseId}?${query.toString()}`;
  }, [anchor, courseId]);

  useLayoutEffect(() => {
    if (!editing) {
      setSelectionMenu(null);
      return;
    }
    setMarkerOpen(false);
    setMoreOpen(false);
    const editor = editorRef.current;
    if (!editor) return;
    editor.textContent = node.content;
    const frame = window.requestAnimationFrame(() => {
      if (!editor.isConnected) return;
      editor.focus();
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      selection?.removeAllRanges();
      selection?.addRange(range);
    });
    // Content is copied only when edit mode opens; user edits must not be reset by prop updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => window.cancelAnimationFrame(frame);
  }, [editing, node.compact]);

  const startEditing = () => {
    setMarkerOpen(false);
    setMoreOpen(false);
    if (node.compact) data.onCompact(node.id, false);
    setEditing(true);
  };

  useEffect(() => {
    if (!data.editSignal || data.editSignal === editSignalRef.current) return;
    editSignalRef.current = data.editSignal;
    startEditing();
  }, [data.editSignal]);

  useEffect(() => {
    data.onEditingChange(node.id, editing);
    return () => {
      if (editing) data.onEditingChange(node.id, false);
    };
  }, [data.onEditingChange, editing, node.id]);

  useEffect(() => {
    if (!markerOpen && !moreOpen) return;
    const closeOnPointerDown = (event: PointerEvent) => {
      if (!cardRef.current?.contains(event.target as globalThis.Node)) {
        setMarkerOpen(false);
        setMoreOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOnPointerDown);
    return () => document.removeEventListener('pointerdown', closeOnPointerDown);
  }, [markerOpen, moreOpen]);

  const finishEditing = (save: boolean) => {
    if (!editing) return;
    const editor = editorRef.current;
    const next = (editor?.innerText ?? '').replace(/\r\n/g, '\n').trim();
    setEditing(false);
    setSelectionMenu(null);
    if (save && next && next !== node.content) data.onContent(node.id, next);
  };

  const handleEditorBlur = () => {
    if (skipBlurSaveRef.current) {
      skipBlurSaveRef.current = false;
      setEditing(false);
      setSelectionMenu(null);
      return;
    }
    finishEditing(true);
  };

  const updateSelectionMenu = () => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (
      !editor ||
      !selection ||
      selection.isCollapsed ||
      selection.rangeCount === 0 ||
      !selection.anchorNode ||
      !editor.contains(selection.anchorNode) ||
      !selection.toString().trim()
    ) {
      setSelectionMenu(null);
      return;
    }
    const rect = selection.getRangeAt(0).getBoundingClientRect();
    if (!rect.width && !rect.height) {
      setSelectionMenu(null);
      return;
    }
    setSelectionMenu({
      left: Math.min(Math.max(rect.left + rect.width / 2, 80), window.innerWidth - 80),
      top: Math.max(72, rect.top - 8),
    });
  };

  const wrapSelection = (prefix: string, suffix = prefix) => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (
      !editor ||
      !selection ||
      selection.isCollapsed ||
      !selection.anchorNode ||
      !editor.contains(selection.anchorNode)
    ) {
      return;
    }
    const selected = selection.toString();
    if (!selected) return;
    document.execCommand('insertText', false, `${prefix}${selected}${suffix}`);
    setSelectionMenu(null);
  };

  const handleCardClick = () => {
    setMarkerOpen(false);
    setMoreOpen(false);
    if (editing) return;
    const now = Date.now();
    if (now - lastClickRef.current < 320) {
      clearPendingActivation();
      lastClickRef.current = 0;
      data.onActivate(node.id);
      startEditing();
    } else {
      lastClickRef.current = now;
      clearPendingActivation();
      pendingActivationNode = node.id;
      pendingActivation = window.setTimeout(() => {
        pendingActivation = null;
        pendingActivationNode = null;
        data.onActivate(node.id);
      }, 250);
    }
  };

  useEffect(
    () => () => {
      if (pendingActivationNode === node.id) clearPendingActivation();
    },
    [node.id],
  );

  const handleDoubleClick = (event: SyntheticEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest('button, a, select, textarea, [contenteditable="true"]')) return;
    event.stopPropagation();
    startEditing();
  };

  const stop = (event: SyntheticEvent) => event.stopPropagation();

  const clearArmTimer = () => {
    if (armTimerRef.current !== null) {
      window.clearTimeout(armTimerRef.current);
      armTimerRef.current = null;
    }
  };

  const resetResizeVisuals = () => {
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
    armedRef.current = false;
    dragStartRef.current = null;
    liveSizeRef.current = null;
    setIsResizing(false);
    setLiveSize(null);
  };

  const handleResizePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || editing || node.compact) return;
    event.stopPropagation();
    event.preventDefault();
    const card = cardRef.current;
    if (!card) return;
    const handle = event.currentTarget;
    try {
      handle.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort; drag still works while the pointer is over the handle.
    }
    dragStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      width: node.size?.width ?? card.offsetWidth,
      height: node.size?.height ?? card.offsetHeight,
      pointerId: event.pointerId,
    };
    armedRef.current = false;
    clearArmTimer();
    armTimerRef.current = window.setTimeout(() => {
      armTimerRef.current = null;
      const start = dragStartRef.current;
      if (!start) return;
      armedRef.current = true;
      const initial = { width: start.width, height: start.height };
      liveSizeRef.current = initial;
      setLiveSize(initial);
      setIsResizing(true);
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'nwse-resize';
    }, RESIZE_ARM_MS);
  };

  const handleResizePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!armedRef.current || !start) return;
    event.stopPropagation();
    const zoom = getZoom() || 1;
    const next = clampNodeSize({
      width: start.width + (event.clientX - start.x) / zoom,
      height: start.height + (event.clientY - start.y) / zoom,
    });
    liveSizeRef.current = next;
    setLiveSize(next);
  };

  const handleResizeEnd = () => {
    clearArmTimer();
    if (!armedRef.current) {
      dragStartRef.current = null;
      return;
    }
    const finalSize = liveSizeRef.current;
    resetResizeVisuals();
    if (finalSize) data.onResize(node.id, finalSize);
  };

  const handleResizeCancel = () => {
    clearArmTimer();
    if (!armedRef.current) {
      dragStartRef.current = null;
      return;
    }
    resetResizeVisuals();
  };

  useEffect(() => {
    if (!isResizing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handleResizeCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isResizing]);

  useEffect(
    () => () => {
      if (armTimerRef.current !== null) window.clearTimeout(armTimerRef.current);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    },
    [],
  );

  if (node.compact) {
    return (
      <div
        ref={cardRef}
        role="treeitem"
        aria-selected={active}
        aria-label={t('Expand node')}
        title={`${t('Expand node')} · ${node.content.slice(0, 80)}`}
        data-active={active ? 'true' : 'false'}
        className={`relative flex h-full w-full cursor-pointer items-center justify-center rounded-full border bg-[var(--knowledge-card)] text-left shadow-[var(--elev-2)] transition hover:border-brand-300 hover:shadow-[var(--elev-3)] ${
          active ? 'border-brand-400 ring-2 ring-brand-300/25' : 'border-[var(--node-border)]'
        }`}
        onClick={(event) => {
          event.stopPropagation();
          data.onActivate(node.id);
          data.onCompact(node.id, false);
        }}
        onDoubleClick={stop}
      >
        <Handle type="target" position={Position.Top} className="!h-1.5 !w-1.5 !border-0 !bg-transparent" />
        <Handle
          type="source"
          position={Position.Bottom}
          className="!h-1.5 !w-1.5 !border-0 !bg-transparent"
        />
        <span className="text-xl leading-none" aria-hidden="true">
          {node.marker ? MARKER_EMOJI[node.marker] : <Icon className="h-4 w-4 text-brand-200" strokeWidth={1.9} />}
        </span>
      </div>
    );
  }

  const cardStyle =
    isResizing && liveSize
      ? { width: liveSize.width, height: liveSize.height }
      : node.size
        ? { width: node.size.width, height: node.size.height }
        : undefined;

  return (
    <div
      ref={cardRef}
      role="treeitem"
      aria-selected={active}
      data-active={active ? 'true' : 'false'}
      style={cardStyle}
      className={`group relative flex h-full w-full ${
        isResizing ? 'cursor-nwse-resize select-none' : editing ? 'cursor-text' : 'cursor-pointer'
      } flex-col overflow-visible rounded-2xl border bg-[var(--knowledge-card)] p-4 text-left transition-[background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
        editing
          ? 'border-brand-500 ring-2 ring-brand-300/30 shadow-[var(--elev-2)]'
          : active
            ? 'border-brand-400 opacity-100 shadow-[var(--elev-2)]'
            : 'border-[var(--node-border)] opacity-90 shadow-sm hover:border-brand-300 hover:opacity-100 hover:shadow-[var(--elev-2)]'
      }`}
      onClick={handleCardClick}
      onDoubleClick={handleDoubleClick}
    >
      <Handle type="target" position={Position.Top} className="!h-1.5 !w-1.5 !border-0 !bg-transparent" />
      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-1.5 !w-1.5 !border-0 !bg-transparent"
      />

      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5 text-slate-500">
          <span
            className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg transition-colors ${
              active ? 'bg-brand-600 text-white' : 'bg-brand-500/10 text-brand-200'
            }`}
            title={t(ROLE_LABEL[node.role])}
          >
            <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
          </span>
          {hiddenChildCount > 0 ? (
            <span className="text-[10px] text-slate-500">+{hiddenChildCount}</span>
          ) : null}
        </div>

        {editing ? (
          <span
            title={t('Esc cancels, Ctrl/Cmd+Enter saves')}
            className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/25 bg-brand-500/10 px-2.5 py-1 text-[10px] font-medium text-brand-200"
          >
            <Pencil className="h-3 w-3" />
            {t('Editing')}
          </span>
        ) : (
          <div className="flex items-center gap-0.5" onClick={stop}>
            <button
              type="button"
              title={t('Marker')}
              aria-label={t('Marker')}
              aria-expanded={markerOpen}
              onClick={() => {
                setMoreOpen(false);
                setMarkerOpen((value) => !value);
              }}
              className="focus-ring grid h-7 w-7 place-items-center rounded-md text-slate-500 transition hover:bg-brand-500/10 hover:text-brand-200"
            >
              {node.marker ? (
                <span className="text-base leading-none">{MARKER_EMOJI[node.marker]}</span>
              ) : (
                <Tag className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              title={t('Collapse node')}
              aria-label={t('Collapse node')}
              onClick={() => data.onCompact(node.id, true)}
              className="focus-ring grid h-7 w-7 place-items-center rounded-md text-slate-500 transition hover:bg-brand-500/10 hover:text-brand-200"
            >
              <ChevronsDownUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              title={t('Expand chain')}
              aria-label={t('Expand chain')}
              data-tour="expand-btn"
              onClick={() => data.onFocusChain(node.id)}
              className="focus-ring grid h-7 w-7 place-items-center rounded-md text-slate-500 transition hover:bg-brand-500/10 hover:text-brand-200"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              title={t('Edit')}
              aria-label={t('Edit')}
              onClick={startEditing}
              className="focus-ring grid h-7 w-7 place-items-center rounded-md text-slate-500 transition hover:bg-brand-500/10 hover:text-brand-200"
            >
              <Pencil className="h-4 w-4" />
            </button>
            {node.childrenIds.length > 0 || node.role !== 'root' ? (
              <button
                type="button"
                title={t('More node actions')}
                aria-label={t('More node actions')}
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setMarkerOpen(false);
                  setMoreOpen((value) => !value);
                }}
                className="focus-ring grid h-7 w-7 place-items-center rounded-md text-slate-500 transition hover:bg-brand-500/10 hover:text-brand-200"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        )}
      </div>

      {markerOpen ? (
        <div
          className="absolute right-3 top-10 z-30 flex items-center gap-0.5 rounded-xl border border-[var(--line)] bg-[var(--surface-popover)] p-1.5 shadow-[var(--elev-2)]"
          onClick={stop}
        >
          {MARKER_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              title={t(option.label)}
              aria-label={t(option.label)}
              onClick={() => {
                data.onMarker(node.id, option.value);
                setMarkerOpen(false);
              }}
              className="grid h-8 w-8 place-items-center rounded-lg text-base transition hover:bg-brand-500/10"
            >
              {option.emoji}
            </button>
          ))}
          {node.marker ? (
            <button
              type="button"
              title={t('Remove marker')}
              aria-label={t('Remove marker')}
              onClick={() => {
                data.onMarker(node.id, undefined);
                setMarkerOpen(false);
              }}
              className="grid h-8 w-7 place-items-center rounded-lg text-xs text-slate-500 transition hover:bg-[var(--surface-subtle)] hover:text-slate-200"
            >
              ×
            </button>
          ) : null}
        </div>
      ) : null}

      {moreOpen && !editing ? (
        <div
          role="menu"
          className="absolute right-3 top-10 z-30 w-40 rounded-xl border border-[var(--line)] bg-[var(--surface-popover)] p-1.5 shadow-[var(--elev-2)]"
          onClick={stop}
        >
          {node.childrenIds.length > 0 ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMoreOpen(false);
                data.onToggleCollapse(node.id);
              }}
              className="focus-ring flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-300 transition hover:bg-brand-500/10 hover:text-brand-100"
            >
              {node.collapsed ? (
                <ChevronRight className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              {node.collapsed ? t('Expand') : t('Collapse')}
            </button>
          ) : null}
          {node.role !== 'root' ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMoreOpen(false);
                data.onDelete(node.id);
              }}
              className="focus-ring flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-rose-300 transition hover:bg-rose-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('Delete')}
            </button>
          ) : null}
        </div>
      ) : null}

      <div
        className="custom-scroll nowheel nodrag nopan min-h-0 flex-1 overflow-y-auto"
        onWheel={(event) => event.stopPropagation()}
      >
        {editing ? (
          <div
            key="node-editor"
            ref={editorRef}
            role="textbox"
            aria-label={t('Edit node content')}
            aria-multiline="true"
            contentEditable
            suppressContentEditableWarning
            spellCheck={false}
            onBlur={handleEditorBlur}
            onMouseUp={updateSelectionMenu}
            onKeyUp={updateSelectionMenu}
            onClick={stop}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                skipBlurSaveRef.current = true;
                editorRef.current?.blur();
                setEditing(false);
                setSelectionMenu(null);
              }
              if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                event.preventDefault();
                editorRef.current?.blur();
              }
            }}
            onPaste={(event) => {
              event.preventDefault();
              const text = event.clipboardData.getData('text/plain');
              if (text) document.execCommand('insertText', false, text);
            }}
            className="nodrag nopan nowheel min-h-full cursor-text whitespace-pre-wrap rounded-xl border border-brand-400/30 bg-[var(--surface-input)] p-2.5 text-[13px] leading-6 text-slate-200 outline-none ring-2 ring-brand-500/15"
          />
        ) : (
          <div key="node-view" className="text-[13px] leading-6 text-slate-300">
            <MarkdownLite text={node.content} />
          </div>
        )}
      </div>

      {editing && selectionMenu
        ? createPortal(
            <div
              role="toolbar"
              aria-label={t('Text formatting')}
              style={{ left: selectionMenu.left, top: selectionMenu.top }}
              className="fixed z-[80] flex -translate-x-1/2 -translate-y-full items-center gap-0.5 rounded-lg border border-[var(--line)] bg-[var(--surface-popover)] p-1 shadow-[var(--elev-2)]"
            >
              <button
                type="button"
                title={t('Bold')}
                aria-label={t('Bold')}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => wrapSelection('**')}
                className="focus-ring grid h-9 w-9 place-items-center rounded-md text-slate-400 transition hover:bg-brand-500/10 hover:text-slate-100"
              >
                <Bold className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title={t('Italic')}
                aria-label={t('Italic')}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => wrapSelection('*')}
                className="focus-ring grid h-9 w-9 place-items-center rounded-md text-slate-400 transition hover:bg-brand-500/10 hover:text-slate-100"
              >
                <Italic className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title={t('Underline')}
                aria-label={t('Underline')}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => wrapSelection('++')}
                className="focus-ring grid h-9 w-9 place-items-center rounded-md text-slate-400 transition hover:bg-brand-500/10 hover:text-slate-100"
              >
                <Underline className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title={t('Highlight text')}
                aria-label={t('Highlight text')}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => wrapSelection('==')}
                className="focus-ring grid h-9 w-9 place-items-center rounded-md text-slate-400 transition hover:bg-brand-500/10 hover:text-slate-100"
              >
                <Highlighter className="h-3.5 w-3.5" />
              </button>
            </div>,
            document.body,
          )
        : null}

      {!editing ? (
        <div
          role="button"
          tabIndex={-1}
          aria-label={t('Resize node')}
          title={t('Hold and drag to resize')}
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizeEnd}
          onPointerCancel={handleResizeCancel}
          onLostPointerCapture={handleResizeCancel}
          onClick={stop}
          onDoubleClick={stop}
          onContextMenu={stop}
          className={`nodrag nopan touch-none absolute bottom-0 right-0 z-20 flex h-5 w-5 cursor-nwse-resize items-end justify-end rounded-br-2xl transition-opacity focus-visible:opacity-100 ${
            isResizing ? 'opacity-100' : 'opacity-50 group-hover:opacity-100'
          }`}
        >
          <span className="pointer-events-none block h-2.5 w-2.5 border-b-2 border-r-2 border-slate-500/60" />
        </div>
      ) : null}

      {anchor ? (
        <Link
          to={sourceHref}
          onClick={(event) => {
            event.stopPropagation();
            data.onActivate(node.id);
          }}
          title={`${t('Open source')}: ${anchor.lessonTitle ?? anchor.lessonId}`}
          className="focus-ring mt-3 flex w-fit max-w-full shrink-0 items-center gap-1.5 rounded-lg border border-brand-400/20 bg-brand-500/10 px-2.5 py-1.5 text-[11px] text-brand-200 transition hover:bg-brand-500/15"
        >
          <Quote className="h-3 w-3 shrink-0" />
          <span className="truncate">
            {anchor.lessonTitle ?? anchor.lessonId}
            {anchor.sectionIndex !== undefined ? `, §${anchor.sectionIndex + 1}` : ''}
            {anchor.blockKind ? `, ${t(BLOCK_LABEL[anchor.blockKind] ?? anchor.blockKind)}` : ''}
          </span>
        </Link>
      ) : null}
    </div>
  );
});

export default KnowledgeNodeCard;
