import dagre from 'dagre';
import type { Edge } from '@xyflow/react';
import type { KnowledgeFlowNode } from '../components/KnowledgeNodeCard';
import type {
  KnowledgeNode,
  KnowledgeNodeMarker,
  KnowledgeNodeSize,
  KnowledgeTree,
} from '../types';
import { getKnowledgeDescendantIds, getVisibleKnowledgeIds } from './knowledgeTree';

export const KNOWLEDGE_NODE_WIDTH = 320;
export const KNOWLEDGE_NODE_MIN_WIDTH = 220;
export const KNOWLEDGE_NODE_MAX_WIDTH = 640;
export const KNOWLEDGE_NODE_MIN_HEIGHT = 120;
export const KNOWLEDGE_NODE_MAX_HEIGHT = 640;
export const COMPACT_NODE_SIZE = 64;

export function estimateNodeHeight(node: KnowledgeNode): number {
  const lines = Math.max(1, Math.ceil(node.content.length / 42));
  const extra = node.sourceAnchor ? 32 : 0;
  return Math.min(370, 126 + Math.min(9, lines) * 18 + extra);
}

export function clampNodeSize(size: KnowledgeNodeSize): KnowledgeNodeSize {
  return {
    width: Math.round(
      Math.min(KNOWLEDGE_NODE_MAX_WIDTH, Math.max(KNOWLEDGE_NODE_MIN_WIDTH, size.width)),
    ),
    height: Math.round(
      Math.min(KNOWLEDGE_NODE_MAX_HEIGHT, Math.max(KNOWLEDGE_NODE_MIN_HEIGHT, size.height)),
    ),
  };
}

/** Size used by layout and rendering: compact > manual size > content estimate. */
export function resolveNodeSize(node: KnowledgeNode | undefined): KnowledgeNodeSize {
  if (!node) return { width: KNOWLEDGE_NODE_WIDTH, height: 180 };
  if (node.compact) return { width: COMPACT_NODE_SIZE, height: COMPACT_NODE_SIZE };
  return clampNodeSize({
    width: node.size?.width ?? KNOWLEDGE_NODE_WIDTH,
    height: node.size?.height ?? estimateNodeHeight(node),
  });
}

export interface KnowledgeNodePosition {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface KnowledgeLayout {
  visibleNodes: KnowledgeNode[];
  visibleIds: Set<string>;
  positions: Map<string, KnowledgeNodePosition>;
}

const LAYOUT_CACHE_LIMIT = 32;
const layoutCache = new Map<string, Map<string, KnowledgeNodePosition>>();

function computePositions(
  visibleNodes: KnowledgeNode[],
  visible: Set<string>,
  sizes: Map<string, KnowledgeNodeSize>,
): Map<string, KnowledgeNodePosition> {
  const graph = new dagre.graphlib.Graph();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({ rankdir: 'TB', nodesep: 46, ranksep: 76, marginx: 24, marginy: 24 });
  visibleNodes.forEach((node) => {
    const size = sizes.get(node.id) ?? { width: KNOWLEDGE_NODE_WIDTH, height: 180 };
    graph.setNode(node.id, { width: size.width, height: size.height });
  });
  visibleNodes.forEach((node) => {
    if (node.parentId && visible.has(node.parentId)) graph.setEdge(node.parentId, node.id);
  });
  try {
    dagre.layout(graph);
  } catch {
    // Fall back to deterministic positions if dagre fails.
  }

  const positions = new Map<string, KnowledgeNodePosition>();
  const fallbackColumns = Math.max(1, Math.ceil(Math.sqrt(Math.max(1, visibleNodes.length))));
  const columnWidth = KNOWLEDGE_NODE_WIDTH + 46;
  visibleNodes.forEach((node, index) => {
    const laid = graph.node(node.id) as { x?: number; y?: number } | undefined;
    const size = sizes.get(node.id) ?? { width: KNOWLEDGE_NODE_WIDTH, height: 180 };
    const x = Number.isFinite(laid?.x)
      ? (laid!.x as number) - size.width / 2
      : (index % fallbackColumns) * columnWidth;
    const y = Number.isFinite(laid?.y)
      ? (laid!.y as number) - size.height / 2
      : Math.floor(index / fallbackColumns) * (size.height + 76);
    positions.set(node.id, { x, y, width: size.width, height: size.height });
  });
  return positions;
}

/**
 * Lay out the visible tree with dagre. Positions are cached by the structural
 * signature (visible ids, parents, sizes) so active-node changes and unrelated
 * course updates never re-run the layout engine.
 */
export function layoutKnowledgeTree(
  tree: KnowledgeTree,
  focusPath: KnowledgeNode[] | null,
): KnowledgeLayout {
  const visibleIds = focusPath
    ? new Set(focusPath.map((node) => node.id))
    : getVisibleKnowledgeIds(tree);
  const visibleNodes = focusPath ?? Object.values(tree.nodes).filter((node) => visibleIds.has(node.id));
  const sizes = new Map(visibleNodes.map((node) => [node.id, resolveNodeSize(node)]));
  const cacheKey = [
    focusPath ? 'focus' : 'full',
    ...visibleNodes.map((node) => {
      const size = sizes.get(node.id);
      return `${node.id}|${node.parentId ?? ''}|${size?.width ?? KNOWLEDGE_NODE_WIDTH}x${size?.height ?? 180}`;
    }),
  ].join(';');

  let positions = layoutCache.get(cacheKey);
  if (!positions) {
    positions = computePositions(visibleNodes, visibleIds, sizes);
    if (layoutCache.size >= LAYOUT_CACHE_LIMIT) {
      const oldest = layoutCache.keys().next().value;
      if (oldest !== undefined) layoutCache.delete(oldest);
    }
    layoutCache.set(cacheKey, positions);
  }

  return { visibleNodes, visibleIds, positions };
}

export interface KnowledgeFlowHandlers {
  onActivate: (id: string) => void;
  onFocusChain: (id: string) => void;
  onToggleCollapse: (id: string) => void;
  onMarker: (id: string, marker: KnowledgeNodeMarker | undefined) => void;
  onContent: (id: string, content: string) => void;
  onDelete: (id: string) => void;
  onEditingChange: (id: string, editing: boolean) => void;
  onResize: (id: string, size: KnowledgeNodeSize) => void;
  onCompact: (id: string, compact: boolean) => void;
}

export function buildKnowledgeFlow(params: {
  tree: KnowledgeTree;
  courseId: string;
  activePathIds: Set<string>;
  handlers: KnowledgeFlowHandlers;
  focusPath: KnowledgeNode[] | null;
  editRequest: { nodeId: string; nonce: number } | null;
}): { nodes: KnowledgeFlowNode[]; edges: Edge[] } {
  const { tree, courseId, activePathIds, handlers, focusPath, editRequest } = params;
  const { visibleNodes, visibleIds, positions } = layoutKnowledgeTree(tree, focusPath);

  const nodes: KnowledgeFlowNode[] = visibleNodes.map((node) => {
    const position = positions.get(node.id);
    const size = resolveNodeSize(node);
    return {
      id: node.id,
      type: 'knowledge',
      position: { x: position?.x ?? 0, y: position?.y ?? 0 },
      style: { width: position?.width ?? size.width, height: position?.height ?? size.height },
      data: {
        node,
        courseId,
        active: node.id === tree.activeNodeId,
        hiddenChildCount:
          node.collapsed && node.childrenIds.length > 0
            ? getKnowledgeDescendantIds(tree, node.id).length
            : 0,
        editSignal: editRequest?.nodeId === node.id ? editRequest.nonce : undefined,
        ...handlers,
      },
      draggable: false,
      connectable: false,
    };
  });

  const edges: Edge[] = [];
  visibleNodes.forEach((node) => {
    if (!node.parentId || !visibleIds.has(node.parentId)) return;
    const active = activePathIds.has(node.id) && activePathIds.has(node.parentId);
    edges.push({
      id: `${node.parentId}->${node.id}`,
      source: node.parentId,
      target: node.id,
      type: 'smoothstep',
      animated: false,
      style: {
        stroke: active ? 'var(--color-brand-400)' : 'var(--color-line)',
        strokeWidth: active ? 1.8 : 1.2,
      },
    });
  });

  return { nodes, edges };
}
