import type { CourseItem, HighlightColor, LearningItem, LessonAnnotation } from '../types';

/**
 * Snapshot of the user-editable parts of a course: the knowledge tree and the
 * lesson highlights (text + chosen colour). Generated bodies, progress and
 * activity are left out so undo never rolls back background generation or
 * study progress.
 */
export interface CourseEditSnapshot {
  knowledgeTree?: CourseItem['knowledgeTree'];
  highlights: Record<string, string[]>;
  highlightColors: Record<string, Record<string, HighlightColor>>;
  annotations: Record<string, LessonAnnotation[]>;
}

export function captureCourseEdit(item: LearningItem): CourseEditSnapshot | null {
  if (item.type !== 'course') return null;
  const highlights: Record<string, string[]> = {};
  const highlightColors: Record<string, Record<string, HighlightColor>> = {};
  const annotations: Record<string, LessonAnnotation[]> = {};
  for (const module of item.modules) {
    for (const lesson of module.lessons) {
      if (lesson.highlights && lesson.highlights.length > 0) {
        highlights[lesson.id] = [...lesson.highlights];
        if (lesson.highlightColors && Object.keys(lesson.highlightColors).length > 0) {
          highlightColors[lesson.id] = { ...lesson.highlightColors };
        }
      }
      if (lesson.annotations && lesson.annotations.length > 0) {
        annotations[lesson.id] = lesson.annotations.map((entry) => ({ ...entry }));
      }
    }
  }
  return { knowledgeTree: item.knowledgeTree, highlights, highlightColors, annotations };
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
      const currentHighlights = lesson.highlights ?? [];
      const savedHighlights = snapshot.highlights[lesson.id] ?? [];
      const sameHighlights =
        currentHighlights.length === savedHighlights.length &&
        currentHighlights.every((value, index) => value === savedHighlights[index]);

      const currentColors = lesson.highlightColors ?? {};
      const savedColors = snapshot.highlightColors[lesson.id] ?? {};
      const colorKeys = new Set([...Object.keys(currentColors), ...Object.keys(savedColors)]);
      let sameColors = true;
      for (const key of colorKeys) {
        if (currentColors[key] !== savedColors[key]) {
          sameColors = false;
          break;
        }
      }

      const currentAnnotations = lesson.annotations ?? [];
      const savedAnnotations = snapshot.annotations?.[lesson.id] ?? [];
      const sameAnnotations =
        currentAnnotations.length === savedAnnotations.length &&
        currentAnnotations.every(
          (entry, index) =>
            entry.id === savedAnnotations[index]?.id &&
            entry.text === savedAnnotations[index]?.text &&
            entry.note === savedAnnotations[index]?.note,
        );

      if (sameHighlights && sameColors && sameAnnotations) return lesson;
      changed = true;

      const next = { ...lesson };
      if (savedHighlights.length > 0) {
        next.highlights = [...savedHighlights];
      } else {
        delete next.highlights;
      }
      if (Object.keys(savedColors).length > 0) {
        next.highlightColors = { ...savedColors };
      } else {
        delete next.highlightColors;
      }
      if (savedAnnotations.length > 0) {
        next.annotations = savedAnnotations.map((entry) => ({ ...entry }));
      } else {
        delete next.annotations;
      }
      return next;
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
