import type { CourseItem, LearningItem } from '../types';

/**
 * Snapshot of the user-editable parts of a course: the knowledge tree and the
 * lesson highlight lists. Generated bodies, progress and activity are left out
 * so undo never rolls back background generation or study progress.
 */
export interface CourseEditSnapshot {
  knowledgeTree?: CourseItem['knowledgeTree'];
  highlights: Record<string, string[]>;
}

export function captureCourseEdit(item: LearningItem): CourseEditSnapshot | null {
  if (item.type !== 'course') return null;
  const highlights: Record<string, string[]> = {};
  for (const module of item.modules) {
    for (const lesson of module.lessons) {
      if (lesson.highlights && lesson.highlights.length > 0) {
        highlights[lesson.id] = [...lesson.highlights];
      }
    }
  }
  return { knowledgeTree: item.knowledgeTree, highlights };
}

export function restoreCourseEdit(
  item: LearningItem,
  snapshot: CourseEditSnapshot,
): LearningItem {
  if (item.type !== 'course') return item;
  let changed = false;

  const modules = item.modules.map((module) => ({
    ...module,
    lessons: module.lessons.map((lesson) => {
      const current = lesson.highlights ?? [];
      const saved = snapshot.highlights[lesson.id] ?? [];
      const same =
        current.length === saved.length && current.every((value, index) => value === saved[index]);
      if (same) return lesson;
      changed = true;
      if (saved.length === 0) {
        const copy = { ...lesson };
        delete copy.highlights;
        return copy;
      }
      return { ...lesson, highlights: [...saved] };
    }),
  }));

  if (item.knowledgeTree !== snapshot.knowledgeTree) changed = true;
  if (!changed) return item;

  let restored: CourseItem = { ...item, modules };
  if (snapshot.knowledgeTree === undefined) {
    const copy = { ...restored };
    delete copy.knowledgeTree;
    restored = copy;
  } else {
    restored = { ...restored, knowledgeTree: snapshot.knowledgeTree };
  }
  return restored;
}
