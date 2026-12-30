import type {
  ActivityEvent,
  CourseItem,
  CourseLesson,
  GuideSection,
  LearningItem,
  LearningType,
  QuizItem,
  RoadmapNode,
  UiLanguage,
  UserData,
} from '../types';

export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

/** Learning formats currently surfaced in the app. */
export function isSupportedLearningType(type: LearningType): type is 'course' | 'quiz' {
  return type === 'course' || type === 'quiz';
}

/**
 * Hide legacy roadmap/guide items and their activity while keeping the stored
 * data intact, so hidden content can be restored later without a migration.
 */
export function getSupportedData(data: UserData): UserData {
  const items = data.items.filter((item) => isSupportedLearningType(item.type));
  if (items.length === data.items.length) return data;
  const ids = new Set(items.map((item) => item.id));
  return {
    ...data,
    items,
    activity: data.activity.filter((event) => ids.has(event.itemId)),
  };
}

export function clamp(value: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, value));
}

export function uid(prefix = ''): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}-${raw}` : raw;
}

export function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function dateKey(date: Date | string): string {
  const value = typeof date === 'string' ? new Date(date) : date;
  const year = value.getFullYear();
  const month = `${value.getMonth() + 1}`.padStart(2, '0');
  const day = `${value.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatMinutes(totalMinutes: number): string {
  const minutes = Math.max(0, Math.round(totalMinutes));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function formatDuration(totalMinutes: number, language: UiLanguage): string {
  const minutes = Math.max(0, Math.round(totalMinutes));
  if (language === 'zh') {
    if (minutes < 60) return `${minutes} 分钟`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest === 0 ? `${hours} 小时` : `${hours} 小时 ${rest} 分钟`;
  }
  return formatMinutes(minutes);
}

export function formatRelativeTime(
  iso: string,
  now: Date = new Date(),
  language: UiLanguage = 'en',
): string {
  const then = new Date(iso);
  const diffMs = now.getTime() - then.getTime();
  if (Number.isNaN(diffMs)) return '';
  const zh = language === 'zh';
  if (diffMs < 60_000) return zh ? '刚刚' : 'Just now';
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) return zh ? `${minutes} 分钟前` : `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return zh ? `${hours} 小时前` : `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return zh ? '昨天' : 'Yesterday';
  if (days < 7) return zh ? `${days} 天前` : `${days}d ago`;
  return then.toLocaleDateString(zh ? 'zh-CN' : 'en-US', { month: 'short', day: 'numeric' });
}

export function formatDate(iso: string, locale = 'en-US'): string {
  return new Date(iso).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function greetingFor(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export const TYPE_LABEL: Record<LearningType, string> = {
  course: 'Course',
  roadmap: 'Roadmap',
  guide: 'Guide',
  quiz: 'Quiz',
};

export const TYPE_NOUN: Record<LearningType, string> = {
  course: 'lesson',
  roadmap: 'milestone',
  guide: 'section',
  quiz: 'question',
};

/* ------------------------------- Progress -------------------------------- */

export function getLessonCount(item: CourseItem): number {
  return item.modules.reduce((sum, module) => sum + module.lessons.length, 0);
}

export function isLessonLoaded(lesson: CourseLesson): boolean {
  return lesson.detailLoaded !== false && lesson.paragraphs.length > 0;
}

export function isNodeLoaded(node: RoadmapNode): boolean {
  return node.detailLoaded !== false && node.why.length > 0 && node.practice.length > 0;
}

export function isSectionLoaded(section: GuideSection): boolean {
  return (
    section.detailLoaded !== false &&
    section.paragraphs.length > 0 &&
    Boolean(section.callout)
  );
}

export function getQuizQuestionTotal(item: QuizItem): number {
  return Math.max(item.questionCount ?? 0, item.questions.length);
}

export function getCompletedUnitIds(item: LearningItem): string[] {
  switch (item.type) {
    case 'course':
      return item.progress.completedLessonIds;
    case 'roadmap':
      return item.progress.completedNodeIds;
    case 'guide':
      return item.progress.readSectionIds;
    case 'quiz':
      return [];
  }
}

export function getTotalUnits(item: LearningItem): number {
  switch (item.type) {
    case 'course':
      return getLessonCount(item);
    case 'roadmap':
      return item.nodes.length;
    case 'guide':
      return item.sections.length;
    case 'quiz':
      return getQuizQuestionTotal(item);
  }
}

export function getCompletedUnits(item: LearningItem): number {
  if (item.type === 'quiz') return item.progress.attempts > 0 ? 1 : 0;
  return getCompletedUnitIds(item).length;
}

export function getItemProgress(item: LearningItem): number {
  if (item.type === 'quiz') return clamp(item.progress.bestScore ?? 0);
  const total = getTotalUnits(item);
  if (total === 0) return 0;
  return clamp(Math.round((getCompletedUnits(item) / total) * 100));
}

export function isItemComplete(item: LearningItem): boolean {
  if (item.type === 'quiz') return (item.progress.bestScore ?? 0) >= item.passScore;
  const total = getTotalUnits(item);
  return total > 0 && getCompletedUnits(item) >= total;
}

export function getCompletedUnitTitles(item: LearningItem): string[] {
  switch (item.type) {
    case 'course': {
      const done = new Set(item.progress.completedLessonIds);
      return item.modules.flatMap((module) =>
        module.lessons.filter((lesson) => done.has(lesson.id)).map((lesson) => lesson.title),
      );
    }
    case 'roadmap': {
      const done = new Set(item.progress.completedNodeIds);
      return item.nodes.filter((node) => done.has(node.id)).map((node) => node.title);
    }
    case 'guide': {
      const done = new Set(item.progress.readSectionIds);
      return item.sections.filter((section) => done.has(section.id)).map((section) => section.title);
    }
    case 'quiz':
      return item.progress.attempts > 0 ? [`Scored ${item.progress.lastScore ?? 0}%`] : [];
  }
}

export function getMinutesLearned(item: LearningItem): number {
  switch (item.type) {
    case 'course': {
      const done = new Set(item.progress.completedLessonIds);
      return item.modules.reduce(
        (sum, module) =>
          sum + module.lessons.reduce((inner, lesson) => inner + (done.has(lesson.id) ? lesson.minutes : 0), 0),
        0,
      );
    }
    case 'roadmap': {
      const done = new Set(item.progress.completedNodeIds);
      return item.nodes.reduce((sum, node) => sum + (done.has(node.id) ? node.minutes : 0), 0);
    }
    case 'guide': {
      const done = new Set(item.progress.readSectionIds);
      return item.sections.reduce((sum, section) => sum + (done.has(section.id) ? section.minutes : 0), 0);
    }
    case 'quiz':
      return item.progress.attempts > 0 ? item.estimatedMinutes * Math.min(item.progress.attempts, 3) : 0;
  }
}

export function getMinutesInvested(data: UserData): number {
  return data.items.reduce((sum, item) => sum + getMinutesLearned(item), 0);
}

export function getStepsCompleted(data: UserData): number {
  return data.items.reduce((sum, item) => sum + getCompletedUnits(item), 0);
}

export function getActivePaths(data: UserData): number {
  return data.items.filter((item) => !isItemComplete(item)).length;
}

export function getCompletedPaths(data: UserData): number {
  return data.items.filter((item) => isItemComplete(item)).length;
}

export function getStreak(activity: ActivityEvent[], now: Date = new Date()): number {
  if (activity.length === 0) return 0;
  const activeDays = new Set(activity.map((event) => dateKey(event.at)));
  const cursor = startOfDay(now);
  if (!activeDays.has(dateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  while (activeDays.has(dateKey(cursor)) && streak < 3650) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export interface DayActivity {
  key: string;
  label: string;
  fullLabel: string;
  count: number;
  isToday: boolean;
}

export function getRecentDaysActivity(
  activity: ActivityEvent[],
  days = 7,
  now: Date = new Date(),
  locale = 'en-US',
): DayActivity[] {
  const today = startOfDay(now);
  const counts = new Map<string, number>();
  for (const event of activity) {
    const key = dateKey(event.at);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const result: DayActivity[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(today);
    date.setDate(date.getDate() - offset);
    const key = dateKey(date);
    result.push({
      key,
      label: date.toLocaleDateString(locale, { weekday: 'short' }),
      fullLabel: date.toLocaleDateString(locale, { month: 'short', day: 'numeric' }),
      count: counts.get(key) ?? 0,
      isToday: offset === 0,
    });
  }
  return result;
}

export function getTodaySteps(activity: ActivityEvent[], now: Date = new Date()): number {
  const today = dateKey(now);
  return activity.filter((event) => dateKey(event.at) === today).length;
}

export function sortByRecent(items: LearningItem[]): LearningItem[] {
  return [...items].sort(
    (a, b) => new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime(),
  );
}

export function sortActivity(activity: ActivityEvent[]): ActivityEvent[] {
  return [...activity].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}
