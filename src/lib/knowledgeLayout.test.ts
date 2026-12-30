import { describe, expect, it } from 'vitest';
import {
  COMPACT_NODE_SIZE,
  clampNodeSize,
  layoutKnowledgeTree,
  resolveNodeSize,
} from './knowledgeLayout';
import type { KnowledgeNode, KnowledgeTree } from '../types';

function node(id: string, parentId: string | null, childrenIds: string[] = [], extra: Partial<KnowledgeNode> = {}): KnowledgeNode {
  return {
    id,
    parentId,
    childrenIds,
    role: 'note',
    content: `Content for ${id}`,
    createdAt: new Date().toISOString(),
    ...extra,
  };
}

function sampleTree(): KnowledgeTree {
  const nodes: Record<string, KnowledgeNode> = {
    root: node('root', null, ['a', 'b'], { role: 'root' }),
    a: node('a', 'root', ['a1']),
    a1: node('a1', 'a'),
    b: node('b', 'root', ['b1'], { collapsed: true }),
    b1: node('b1', 'b'),
  };
  return { rootId: 'root', activeNodeId: 'a', nodes, createdAt: new Date().toISOString() };
}

describe('layoutKnowledgeTree', () => {
  it('hides descendants of collapsed nodes', () => {
    const layout = layoutKnowledgeTree(sampleTree(), null);
    expect(layout.visibleNodes.map((entry) => entry.id).sort()).toEqual(['a', 'a1', 'b', 'root']);
    expect(layout.positions.has('b1')).toBe(false);
  });

  it('focus mode lays out only the focused chain', () => {
    const tree = sampleTree();
    const focusPath = [tree.nodes.root, tree.nodes.a];
    const layout = layoutKnowledgeTree(tree, focusPath);
    expect(layout.visibleNodes.map((entry) => entry.id)).toEqual(['root', 'a']);
  });

  it('reuses cached positions for the same structure', () => {
    const tree = sampleTree();
    const first = layoutKnowledgeTree(tree, null);
    const second = layoutKnowledgeTree({ ...tree, activeNodeId: 'a1' }, null);
    expect(second.positions).toBe(first.positions);
  });

  it('honours manual node sizes, clamps them and uses the compact badge size', () => {
    const tree = sampleTree();
    tree.nodes.a.size = { width: 500, height: 300 };
    const sized = layoutKnowledgeTree(tree, null);
    expect(sized.positions.get('a')).toMatchObject({ width: 500, height: 300 });

    expect(clampNodeSize({ width: 10, height: 10 })).toEqual({ width: 220, height: 120 });
    expect(clampNodeSize({ width: 9999, height: 9999 })).toEqual({ width: 640, height: 640 });

    const compact = layoutKnowledgeTree(
      {
        ...tree,
        nodes: { ...tree.nodes, a: { ...tree.nodes.a, compact: true } },
      },
      null,
    );
    expect(compact.positions.get('a')).toMatchObject({
      width: COMPACT_NODE_SIZE,
      height: COMPACT_NODE_SIZE,
    });
    expect(resolveNodeSize({ ...tree.nodes.a, compact: true })).toEqual({
      width: COMPACT_NODE_SIZE,
      height: COMPACT_NODE_SIZE,
    });
  });
});
