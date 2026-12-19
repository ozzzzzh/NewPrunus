import dagre from 'dagre';
import type { Edge } from '@xyflow/react';
import type { KnowledgeFlowNode } from '../components/KnowledgeNodeCard';
import type { KnowledgeNode, KnowledgeNodeMarker, KnowledgeTree } from '../types';
import { getKnowledgeDescendantIds, getVisibleKnowledgeIds } from './knowledgeTree';

export const KNOWLEDGE_NODE_WIDTH = 320;

export function estimateNodeHeight(node: KnowledgeNode): number {
  const lines = Math.max(1, Math.ceil(node.content.length / 42));
  const extra = node.sourceAnchor ? 32 : 0;
  return Math.min(370, 126 + Math.min(9, lines) * 18 + extra);
}

export interface KnowledgeNodePosition {
  x: number;
  y: number;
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
  heights: Map<string, number>,
): Map<string, KnowledgeNodePosition> {
  const graph = new dagre.graphlib.Graph();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({ rankdir: 'TB', nodesep: 46, ranksep: 76, marginx: 24, marginy: 24 });
  visibleNodes.forEach((node) => {
    graph.setNode(node.id, {
      width: KNOWLEDGE_NODE_WIDTH,
      height: heights.get(node.id) ?? 180,
    });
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
  visibleNodes.forEach((node, index) => {
    const laid = graph.node(node.id) as { x?: number; y?: number } | undefined;
    const height = heights.get(node.id) ?? 180;
    const x = Number.isFinite(laid?.x)
      ? (laid!.x as number) - KNOWLEDGE_NODE_WIDTH / 2
      : (index % fallbackColumns) * (KNOWLEDGE_NODE_WIDTH + 46);
    const y = Number.isFinite(laid?.y)
      ? (laid!.y as number) - height / 2
      : Math.floor(index / fallbackColumns) * (height + 76);
    positions.set(node.id, { x, y, height });
  });
  return positions;
}

/**
 * Lay out the visible tree with dagre. Positions are cached by the structural
 * signature (visible ids, parents, estimated heights, focus mode) so active-node
 * changes and unrelated course updates never re-run the layout engine.
 */
export function layoutKnowledgeTree(
  tree: KnowledgeTree,
  focusPath: KnowledgeNode[] | null,
): KnowledgeLayout {
  const visibleIds = focusPath
    ? new Set(focusPath.map((node) => node.id))
    : getVisibleKnowledgeIds(tree);
  const visibleNodes = focusPath ?? Object.values(tree.nodes).filter((node) => visibleIds.has(node.id));
  const heights = new Map(visibleNodes.map((node) => [node.id, estimateNodeHeight(node)]));
  const cacheKey = [
    focusPath ? 'focus' : 'full',
    ...visibleNodes.map((node) => `${node.id}|${node.parentId ?? ''}|${heights.get(node.id)}`),
  ].join(';');

  let positions = layoutCache.get(cacheKey);
  if (!positions) {
    positions = computePositions(visibleNodes, visibleIds, heights);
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
    const height = position?.height ?? 180;
    return {
      id: node.id,
      type: 'knowledge',
      position: { x: position?.x ?? 0, y: position?.y ?? 0 },
      style: { width: KNOWLEDGE_NODE_WIDTH, height },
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
