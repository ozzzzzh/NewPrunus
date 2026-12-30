import { describe, expect, it } from 'vitest';
import { parseUserDataBackup, serializeUserData } from './backup';
import { emptyData, mergeUserData, normalizeStoredData } from './storage';
import type { LearningItem, UserData } from '../types';

function courseItem(id = 'course-1'): LearningItem {
  const now = new Date().toISOString();
  return {
    id,
    type: 'course',
    topic: 'Rust ownership',
    title: 'Rust ownership',
    description: 'A course',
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
        summary: 'Summary',
        lessons: [
          {
            id: 'lesson-1',
            title: 'Lesson',
            summary: 'Summary',
            minutes: 10,
            paragraphs: ['Body'],
            practice: 'Practice',
          },
        ],
      },
    ],
    progress: { completedLessonIds: [] },
  };
}

describe('normalizeStoredData', () => {
  it('keeps structurally valid items and drops corrupt ones', () => {
    const valid = courseItem();
    const data = normalizeStoredData({
      version: 2,
      items: [
        valid,
        { id: 'broken', type: 'course', title: 'Broken', progress: {} },
        { id: 'unknown', type: 'other', title: 'Unknown', progress: {} },
      ],
      activity: [
        { id: 'evt-1', kind: 'lesson', label: 'Lesson', itemId: 'course-1', at: new Date().toISOString() },
        { id: 'evt-bad' },
      ],
    });
    expect(data.items).toHaveLength(1);
    expect(data.items[0].id).toBe('course-1');
    expect(data.activity).toHaveLength(1);
  });

  it('reads legacy data without a version envelope', () => {
    const data = normalizeStoredData({ items: [courseItem()], activity: [] });
    expect(data.items).toHaveLength(1);
  });

  it('preserves and normalizes the study plan across merges', () => {
    const data = normalizeStoredData({
      items: [],
      activity: [],
      studyPlan: { dailyMinutes: 47, daysPerWeek: 9 },
    });
    expect(data.studyPlan).toEqual({ dailyMinutes: 45, daysPerWeek: 7 });
    const merged = mergeUserData(emptyData(), data);
    expect(merged.studyPlan).toEqual({ dailyMinutes: 45, daysPerWeek: 7 });
  });

  it('returns empty workspaces for non-object input', () => {
    expect(normalizeStoredData(null)).toEqual(emptyData());
    expect(normalizeStoredData('nope')).toEqual(emptyData());
  });
});

describe('workspace backup', () => {
  it('round-trips through serialize/parse', () => {
    const data: UserData = { items: [courseItem()], activity: [] };
    const restored = parseUserDataBackup(serializeUserData(data));
    expect(restored.items).toHaveLength(1);
    expect(restored.items[0].id).toBe('course-1');
  });

  it('rejects files that are not workspace backups', () => {
    expect(() => parseUserDataBackup('not json')).toThrow();
    expect(() => parseUserDataBackup(JSON.stringify({ hello: 'world' }))).toThrow();
  });
});

describe('mergeUserData', () => {
  it('deduplicates items and events by id', () => {
    const base: UserData = { items: [courseItem('a')], activity: [] };
    const extra: UserData = { items: [courseItem('a'), courseItem('b')], activity: [] };
    const merged = mergeUserData(base, extra);
    expect(merged.items.map((item) => item.id)).toEqual(['a', 'b']);
  });
});
