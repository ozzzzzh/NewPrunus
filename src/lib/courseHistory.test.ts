import { describe, expect, it } from 'vitest';
import { captureCourseEdit, restoreCourseEdit } from './courseHistory';
import type { CourseItem, KnowledgeTree, LearningItem } from '../types';

function makeCourse(): CourseItem {
  const now = new Date().toISOString();
  const tree: KnowledgeTree = {
    rootId: 'root',
    activeNodeId: 'root',
    createdAt: now,
    nodes: {
      root: {
        id: 'root',
        parentId: null,
        childrenIds: [],
        role: 'root',
        content: 'Rust ownership',
        createdAt: now,
      },
    },
  };
  return {
    id: 'course-1',
    type: 'course',
    topic: 'Rust ownership',
    title: 'Rust ownership',
    description: '',
    level: 'Beginner',
    estimatedMinutes: 30,
    tags: [],
    packId: 'llm',
    category: 'Development',
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    modules: [
      {
        id: 'module-1',
        title: 'Module',
        summary: '',
        lessons: [
          {
            id: 'lesson-1',
            title: 'Lesson',
            summary: '',
            minutes: 10,
            paragraphs: ['Body'],
            practice: 'Practice',
            highlights: ['owned value'],
            highlightColors: { 'owned value': 'green' },
            annotations: [{ id: 'a1', text: 'owned value', note: 'Remember drop order' }],
          },
        ],
      },
    ],
    progress: { completedLessonIds: [] },
    knowledgeTree: tree,
  };
}

describe('course edit history', () => {
  it('restores both the knowledge tree and lesson highlights', () => {
    const before = makeCourse();
    const snapshot = captureCourseEdit(before);
    expect(snapshot).not.toBeNull();

    const edited: CourseItem = {
      ...before,
      modules: [
        {
          ...before.modules[0],
          lessons: [
            {
              ...before.modules[0].lessons[0],
              highlights: ['owned value', 'borrow'],
              highlightColors: { 'owned value': 'blue', borrow: 'yellow' },
              annotations: [
                { id: 'a1', text: 'owned value', note: 'Changed note' },
                { id: 'a2', text: 'borrow', note: 'New note' },
              ],
            },
          ],
        },
      ],
      knowledgeTree: {
        ...before.knowledgeTree!,
        nodes: {
          ...before.knowledgeTree!.nodes,
          extra: {
            id: 'extra',
            parentId: 'root',
            childrenIds: [],
            role: 'note',
            content: 'New note',
            createdAt: new Date().toISOString(),
          },
        },
      },
    };

    const restored = restoreCourseEdit(edited, snapshot!) as CourseItem;
    expect(restored.updatedAt).toBe(before.updatedAt);
    expect(restored.modules[0].lessons[0].highlights).toEqual(['owned value']);
    expect(restored.modules[0].lessons[0].highlightColors).toEqual({ 'owned value': 'green' });
    expect(restored.modules[0].lessons[0].annotations).toEqual([
      { id: 'a1', text: 'owned value', note: 'Remember drop order' },
    ]);
    expect(restored.knowledgeTree).toBe(before.knowledgeTree);
    expect(Object.keys(restored.knowledgeTree!.nodes)).toEqual(['root']);
  });

  it('restores a colour-only change on an existing highlight', () => {
    const before = makeCourse();
    const snapshot = captureCourseEdit(before)!;
    const edited: CourseItem = {
      ...before,
      modules: [
        {
          ...before.modules[0],
          lessons: [
            {
              ...before.modules[0].lessons[0],
              highlightColors: { 'owned value': 'purple' },
            },
          ],
        },
      ],
    };
    const restored = restoreCourseEdit(edited, snapshot) as CourseItem;
    expect(restored.modules[0].lessons[0].highlightColors).toEqual({ 'owned value': 'green' });
  });

  it('removes highlights and colours that did not exist before the edit', () => {
    const before = makeCourse();
    delete before.modules[0].lessons[0].highlights;
    delete before.modules[0].lessons[0].highlightColors;
    delete before.modules[0].lessons[0].annotations;
    const snapshot = captureCourseEdit(before)!;
    const edited: CourseItem = {
      ...before,
      modules: [
        {
          ...before.modules[0],
          lessons: [
            {
              ...before.modules[0].lessons[0],
              highlights: ['first'],
              highlightColors: { first: 'pink' },
              annotations: [{ id: 'a9', text: 'first', note: 'New annotation' }],
            },
          ],
        },
      ],
    };
    const restored = restoreCourseEdit(edited, snapshot) as CourseItem;
    expect(restored.modules[0].lessons[0].highlights).toBeUndefined();
    expect(restored.modules[0].lessons[0].highlightColors).toBeUndefined();
    expect(restored.modules[0].lessons[0].annotations).toBeUndefined();
  });

  it('returns the same reference when nothing differs and ignores non-course items', () => {
    const course = makeCourse();
    const snapshot = captureCourseEdit(course)!;
    expect(restoreCourseEdit(course, snapshot)).toBe(course);
    const quiz = { ...course, type: 'quiz' } as unknown as LearningItem;
    expect(captureCourseEdit(quiz)).toBeNull();
    expect(restoreCourseEdit(quiz, snapshot)).toBe(quiz);
  });
});
