import { describe, expect, it } from 'vitest';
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
} from './knowledgeTree';

function treeWithBranch() {
  let tree = createKnowledgeTree('Rust ownership');
  const source = createKnowledgeNode({ role: 'source', content: 'Every value has one owner.', parentId: tree.rootId });
  const first = addKnowledgeNode(tree, tree.rootId, source);
  tree = first.tree;
  const question = createKnowledgeNode({ role: 'question', content: 'Why?', parentId: source.id });
  const second = addKnowledgeNode(tree, source.id, question);
  tree = second.tree;
  const answer = createKnowledgeNode({ role: 'answer', content: 'Because it moves.', parentId: question.id });
  return addKnowledgeNode(tree, question.id, answer).tree;
}

describe('knowledge tree', () => {
  it('stores flat nodes with parent/child links and returns the ancestor chain', () => {
    const tree = treeWithBranch();
    const source = Object.values(tree.nodes).find((node) => node.role === 'source')!;
    const question = Object.values(tree.nodes).find((node) => node.role === 'question')!;
    const answer = Object.values(tree.nodes).find((node) => node.role === 'answer')!;
    expect(source.childrenIds).toEqual([question.id]);
    expect(question.parentId).toBe(source.id);
    expect(question.childrenIds).toEqual([answer.id]);
    expect(answer.parentId).toBe(question.id);
    expect(answer.childrenIds).toEqual([]);
    expect(getKnowledgePath(tree, answer.id).map((node) => node.role)).toEqual([
      'root',
      'source',
      'question',
      'answer',
    ]);
  });

  it('collapses descendants without deleting them and restores them on expand', () => {
    const tree = treeWithBranch();
    const root = tree.nodes[tree.rootId];
    expect(getKnowledgeDescendantIds(tree, root.id)).toHaveLength(3);
    const collapsed = setKnowledgeCollapsed(tree, root.id, true);
    const visible = getVisibleKnowledgeIds(collapsed);
    expect(visible.size).toBe(1);
    const expanded = setKnowledgeCollapsed(collapsed, root.id, false);
    expect(getVisibleKnowledgeIds(expanded).size).toBe(4);
  });

  it('edits content, stores a manual marker and moves the active node', () => {
    const tree = treeWithBranch();
    const source = Object.values(tree.nodes).find((node) => node.role === 'source')!;
    let next = updateKnowledgeNode(tree, source.id, { content: 'Edited excerpt' });
    next = setKnowledgeMarker(next, source.id, 'peach');
    next = setKnowledgeActive(next, source.id);
    expect(next.nodes[source.id].content).toBe('Edited excerpt');
    expect(next.nodes[source.id].marker).toBe('peach');
    expect(next.activeNodeId).toBe(source.id);
  });

  it('deletes the whole subtree and returns focus to the parent', () => {
    const tree = treeWithBranch();
    const question = Object.values(tree.nodes).find((node) => node.role === 'question')!;
    const source = Object.values(tree.nodes).find((node) => node.role === 'source')!;
    const next = deleteKnowledgeSubtree(tree, question.id);
    expect(next.nodes[question.id]).toBeUndefined();
    expect(Object.values(next.nodes).some((node) => node.role === 'answer')).toBe(false);
    expect(next.nodes[source.id].childrenIds).toEqual([]);
    expect(next.activeNodeId).toBe(source.id);
    expect(deleteKnowledgeSubtree(next, next.rootId)).toBe(next);
  });
});
