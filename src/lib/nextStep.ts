import type { LearningItem } from '../types';

export interface NextLearningStep {
  title: string;
  minutes: number;
  href: string;
}

export function getNextLearningStep(item: LearningItem): NextLearningStep {
  if (item.type === 'course') {
    const done = new Set(item.progress.completedLessonIds);
    for (const module of item.modules) {
      for (const lesson of module.lessons) {
        if (done.has(lesson.id)) continue;
        return {
          title: lesson.title,
          minutes: Math.max(1, Math.round(Number(lesson.minutes) || 20)),
          href: `/learn/${item.id}?lesson=${encodeURIComponent(lesson.id)}`,
        };
      }
    }
    return { title: item.title, minutes: item.estimatedMinutes, href: `/learn/${item.id}` };
  }
  return { title: item.title, minutes: item.estimatedMinutes, href: `/learn/${item.id}` };
}
