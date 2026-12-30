import { generateLocalLearningItem } from '../engine/local';
import type {
  ActivityEvent,
  ActivityKind,
  CourseItem,
  LearningItem,
  QuizItem,
  UiLanguage,
  UserData,
} from '../types';
import { uid } from './utils';

export const DEMO_EMAIL = 'demo@skilltrail.app';
export const DEMO_PASSWORD = 'demo1234';
export const DEMO_NAME = 'Alex Morgan';

function atDay(daysAgo: number, hour: number, minute = 0): string {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  date.setDate(date.getDate() - daysAgo);
  const now = Date.now();
  if (date.getTime() > now) {
    // Keep today's seeded activity in the past even if the app is opened early.
    return new Date(now - Math.max(20, daysAgo * 24 * 60) * 60_000).toISOString();
  }
  return date.toISOString();
}

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

function makeEvent(
  kind: ActivityKind,
  label: string,
  itemId: string,
  at: string,
  unitId?: string,
): ActivityEvent {
  return { id: uid('evt'), kind, label, itemId, unitId, at };
}

function withDates(
  item: LearningItem,
  createdAt: string,
  lastAccessedAt: string,
): LearningItem {
  return { ...item, createdAt, updatedAt: lastAccessedAt, lastAccessedAt };
}

/**
 * A realistic starting workspace for the local demo account: a course in
 * progress and two quiz attempts.
 */
export function buildDemoData(language: UiLanguage = 'en'): UserData {
  const react = generateLocalLearningItem('React', 'course', language) as CourseItem;
  const sqlQuiz = generateLocalLearningItem('PostgreSQL performance tuning', 'quiz', language) as QuizItem;
  const pythonQuiz = generateLocalLearningItem('Python', 'quiz', language) as QuizItem;

  const reactLessons = react.modules.flatMap((module) => module.lessons);
  const reactDone = reactLessons.slice(0, 4);
  react.progress = {
    completedLessonIds: reactDone.map((lesson) => lesson.id),
    currentLessonId: reactDone[reactDone.length - 1]?.id,
  };

  const sqlAttemptAt = atDay(4, 14, 15);
  sqlQuiz.progress = {
    attempts: 1,
    bestScore: 60,
    lastScore: 60,
    lastAttemptAt: sqlAttemptAt,
    lastAnswers: sqlQuiz.questions.map((question, index) => (index === 1 || index === 2 || index === 3 ? question.answerIndex : null)),
  };

  const pythonAttemptAt = atDay(7, 16, 20);
  pythonQuiz.progress = {
    attempts: 1,
    bestScore: 100,
    lastScore: 100,
    lastAttemptAt: pythonAttemptAt,
    lastAnswers: pythonQuiz.questions.map((question) => question.answerIndex),
  };

  const reactAccessed = minutesAgo(45);
  const sqlAccessed = minutesAgo(60 * 24 * 3);
  const pythonAccessed = minutesAgo(60 * 24 * 8);

  const items: LearningItem[] = [
    withDates(react, atDay(6, 8, 30), reactAccessed),
    withDates(sqlQuiz, atDay(7, 11, 0), sqlAccessed),
    withDates(pythonQuiz, atDay(10, 12, 0), pythonAccessed),
  ];

  const activity: ActivityEvent[] = [
    // React course: four completed lessons across six days.
    makeEvent('lesson', reactLessons[0].title, react.id, atDay(5, 9, 10), reactLessons[0].id),
    makeEvent('lesson', reactLessons[1].title, react.id, atDay(3, 19, 20), reactLessons[1].id),
    makeEvent('lesson', reactLessons[2].title, react.id, atDay(1, 8, 40), reactLessons[2].id),
    makeEvent('lesson', reactLessons[3].title, react.id, atDay(0, 9, 0), reactLessons[3].id),

    // Quiz attempts.
    makeEvent('quiz', `${sqlQuiz.title} — scored 60%`, sqlQuiz.id, sqlAttemptAt, uid('attempt')),
    makeEvent('quiz', `${pythonQuiz.title} — scored 100%`, pythonQuiz.id, pythonAttemptAt, uid('attempt')),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return { items, activity };
}
