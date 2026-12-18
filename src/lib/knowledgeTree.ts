import type {
  CourseItem,
  KnowledgeNode,
  KnowledgeNodeMarker,
  KnowledgeNodeRole,
  KnowledgeSourceAnchor,
  KnowledgeTree,
} from '../types';

function newId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `kn-${crypto.randomUUID()}`;
  }
  return `kn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createKnowledgeTree(title: string): KnowledgeTree {
  const now = new Date().toISOString();
  const rootId = newId();
  const root: KnowledgeNode = {
    id: rootId,
    parentId: null,
    childrenIds: [],
    role: 'root',
    content: title,
    createdAt: now,
  };
  return {
    rootId,
    activeNodeId: rootId,
    nodes: { [rootId]: root },
    createdAt: now,
  };
}

export function ensureKnowledgeTree(item: CourseItem): KnowledgeTree {
  return item.knowledgeTree ?? createKnowledgeTree(item.title);
}

export function createKnowledgeNode(params: {
  role: KnowledgeNodeRole;
  content: string;
  parentId: string | null;
  sourceAnchor?: KnowledgeSourceAnchor;
}): KnowledgeNode {
  return {
    id: newId(),
    parentId: params.parentId,
    childrenIds: [],
    role: params.role,
    content: params.content,
    createdAt: new Date().toISOString(),
    ...(params.sourceAnchor ? { sourceAnchor: params.sourceAnchor } : {}),
  };
}

export function addKnowledgeNode(
  tree: KnowledgeTree,
  parentId: string | null,
  node: KnowledgeNode,
): { tree: KnowledgeTree; node: KnowledgeNode } {
  const fallbackRoot = tree.nodes[tree.rootId];
  const parent = (parentId && tree.nodes[parentId]) || fallbackRoot;
  if (!parent) return { tree, node };
  const normalizedNode: KnowledgeNode = {
    ...node,
    parentId: parent.id,
  };
  const nodes = { ...tree.nodes };
  nodes[parent.id] = {
    ...parent,
    childrenIds: parent.childrenIds.includes(normalizedNode.id)
      ? parent.childrenIds
      : [...parent.childrenIds, normalizedNode.id],
  };
  nodes[normalizedNode.id] = normalizedNode;
  return {
    tree: {
      ...tree,
      nodes,
      activeNodeId: normalizedNode.id,
    },
    node: normalizedNode,
  };
}

export function getKnowledgePath(tree: KnowledgeTree, nodeId: string): KnowledgeNode[] {
  const path: KnowledgeNode[] = [];
  const seen = new Set<string>();
  let current: KnowledgeNode | undefined = tree.nodes[nodeId];
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.push(current);
    current = current.parentId ? tree.nodes[current.parentId] : undefined;
  }
  return path.reverse();
}

export function getKnowledgeDescendantIds(tree: KnowledgeTree, nodeId: string): string[] {
  const result: string[] = [];
  const stack = [...(tree.nodes[nodeId]?.childrenIds ?? [])];
  const seen = new Set<string>();
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const node = tree.nodes[id];
    if (!node) continue;
    result.push(id);
    stack.push(...node.childrenIds);
  }
  return result;
}

export function getVisibleKnowledgeIds(tree: KnowledgeTree): Set<string> {
  const visible = new Set<string>();
  const visit = (id: string) => {
    if (visible.has(id)) return;
    const node = tree.nodes[id];
    if (!node) return;
    visible.add(id);
    if (node.collapsed) return;
    node.childrenIds.forEach(visit);
  };
  visit(tree.rootId);
  return visible;
}

export function updateKnowledgeNode(
  tree: KnowledgeTree,
  nodeId: string,
  patch: Partial<Pick<KnowledgeNode, 'content' | 'sourceAnchor' | 'marker' | 'collapsed'>>,
): KnowledgeTree {
  const node = tree.nodes[nodeId];
  if (!node) return tree;
  return {
    ...tree,
    nodes: {
      ...tree.nodes,
      [nodeId]: {
        ...node,
        ...patch,
        updatedAt: new Date().toISOString(),
      },
    },
  };
}

export function setKnowledgeActive(tree: KnowledgeTree, nodeId: string): KnowledgeTree {
  if (!tree.nodes[nodeId]) return tree;
  return { ...tree, activeNodeId: nodeId };
}

export function setKnowledgeCollapsed(
  tree: KnowledgeTree,
  nodeId: string,
  collapsed: boolean,
): KnowledgeTree {
  return updateKnowledgeNode(tree, nodeId, { collapsed });
}

export function setKnowledgeMarker(
  tree: KnowledgeTree,
  nodeId: string,
  marker: KnowledgeNodeMarker | undefined,
): KnowledgeTree {
  const node = tree.nodes[nodeId];
  if (!node) return tree;
  const nextNode = { ...node, updatedAt: new Date().toISOString() };
  if (marker) nextNode.marker = marker;
  else delete nextNode.marker;
  return { ...tree, nodes: { ...tree.nodes, [nodeId]: nextNode } };
}

export function deleteKnowledgeSubtree(tree: KnowledgeTree, nodeId: string): KnowledgeTree {
  if (nodeId === tree.rootId || !tree.nodes[nodeId]) return tree;
  const node = tree.nodes[nodeId];
  const removeIds = new Set([nodeId, ...getKnowledgeDescendantIds(tree, nodeId)]);
  const nodes: Record<string, KnowledgeNode> = {};
  for (const [id, entry] of Object.entries(tree.nodes)) {
    if (!removeIds.has(id)) nodes[id] = entry;
  }
  const parent = node.parentId ? nodes[node.parentId] : undefined;
  if (parent) {
    nodes[parent.id] = {
      ...parent,
      childrenIds: parent.childrenIds.filter((id) => id !== nodeId),
    };
  }
  return {
    ...tree,
    nodes,
    activeNodeId: node.parentId && nodes[node.parentId] ? node.parentId : tree.rootId,
  };
}
