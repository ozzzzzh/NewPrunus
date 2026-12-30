import { describe, expect, it } from 'vitest';
import { buildMonthCalendar, buildStudyPlan, normalizeStudyPlan } from './studyPlan';
import type { ActivityEvent, CourseItem, UserData } from '../types';

function course(overrides: Partial<CourseItem> = {}): CourseItem {
  const now = new Date(2026, 11, 20).toISOString();
  return {
    id: 'course-plan',
    type: 'course',
    topic: 'Plan me',
    title: 'Plan me',
    description: 'Course used by planner tests',
    level: 'Beginner',
    estimatedMinutes: 60,
    tags: [],
    packId: 'test',
    category: 'Development',
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    modules: [
      {
        id: 'module-1',
        title: 'Module 1',
        summary: 'Module',
        lessons: [
          { id: 'l1', title: 'Lesson one', summary: 'One', minutes: 20, paragraphs: ['Body'], practice: 'Do one' },
          { id: 'l2', title: 'Lesson two', summary: 'Two', minutes: 15, paragraphs: ['Body'], practice: 'Do two' },
          { id: 'l3', title: 'Lesson three', summary: 'Three', minutes: 20, paragraphs: ['Body'], practice: 'Do three' },
        ],
      },
    ],
    progress: { completedLessonIds: [] },
    ...overrides,
  };
}

function activity(): ActivityEvent[] {
  const today = new Date(2026, 11, 24, 9, 0).toISOString();
  return [
    { id: 'a1', kind: 'lesson', label: 'Lesson one', itemId: 'course-plan', at: today },
    { id: 'a2', kind: 'lesson', label: 'Lesson one', itemId: 'course-plan', at: today },
  ];
}

describe('normalizeStudyPlan', () => {
  it('clamps sliders into supported bounds', () => {
    expect(normalizeStudyPlan(undefined)).toEqual({ dailyMinutes: 30, daysPerWeek: 7 });
    expect(normalizeStudyPlan({ dailyMinutes: 3, daysPerWeek: 0 })).toEqual({
      dailyMinutes: 10,
      daysPerWeek: 1,
    });
    expect(normalizeStudyPlan({ dailyMinutes: 400, daysPerWeek: 12 })).toEqual({
      dailyMinutes: 180,
      daysPerWeek: 7,
    });
  });
});

describe('buildStudyPlan', () => {
  const now = new Date(2026, 11, 24, 10, 0);

  it('automatically schedules pending lessons from the library', () => {
    const data: UserData = { items: [course()], activity: activity() };
    const plan = buildStudyPlan(data, { dailyMinutes: 30, daysPerWeek: 7 }, now);
    expect(plan.totalPendingUnits).toBe(3);
    expect(plan.totalPendingMinutes).toBe(55);
    expect(plan.today.isStudyDay).toBe(true);
    expect(plan.today.units.map((unit) => unit.title)).toEqual(['Lesson one']);
    expect(plan.today.minutes).toBe(20);
    expect(plan.today.units[0].href).toBe('/learn/course-plan?lesson=l1');
    expect(plan.todayCompletedSteps).toBe(2);
    expect(plan.todayProgressPercent).toBe(100);
    expect(plan.estimatedStudyDays).toBe(3);
    expect(plan.estimatedFinishDate?.getDate()).toBe(26);
    expect(plan.nextUnit?.title).toBe('Lesson one');
  });

  it('reacts to a higher intensity by fitting more into each day', () => {
    const data: UserData = { items: [course()], activity: [] };
    const light = buildStudyPlan(data, { dailyMinutes: 20, daysPerWeek: 7 }, now);
    const intense = buildStudyPlan(data, { dailyMinutes: 60, daysPerWeek: 7 }, now);
    expect(light.estimatedStudyDays).toBe(3);
    expect(intense.estimatedStudyDays).toBe(1);
    expect(intense.today.units).toHaveLength(3);
    expect(intense.today.minutes).toBe(55);
    expect(intense.todayProgressPercent).toBe(0);
  });

  it('honours rest days and skips completed lessons', () => {
    const data: UserData = {
      items: [course({ progress: { completedLessonIds: ['l1'] } })],
      activity: [],
    };
    // 2026-12-24 is a Thursday; a 1-day plan studies on Wednesday.
    const plan = buildStudyPlan(data, { dailyMinutes: 30, daysPerWeek: 1 }, now);
    expect(plan.totalPendingUnits).toBe(2);
    expect(plan.today.isStudyDay).toBe(false);
    expect(plan.today.units).toHaveLength(0);
    expect(plan.todayProgressPercent).toBe(0);
    expect(plan.schedule.find((day) => day.units.length > 0)?.units[0].title).toBe('Lesson two');
  });

  it('reports a complete plan when there is nothing left', () => {
    const data: UserData = {
      items: [course({ progress: { completedLessonIds: ['l1', 'l2', 'l3'] } })],
      activity: [],
    };
    const plan = buildStudyPlan(data, undefined, now);
    expect(plan.totalPendingUnits).toBe(0);
    expect(plan.todayProgressPercent).toBe(100);
    expect(plan.estimatedFinishDate).toBeNull();
  });
});

describe('buildMonthCalendar', () => {
  it('builds a Monday-first grid with activity counts and today', () => {
    const cells = buildMonthCalendar(
      [{ at: new Date(2026, 11, 24, 9, 0).toISOString() }],
      2026,
      11,
      new Date(2026, 11, 24, 10, 0),
    );
    expect(cells).toHaveLength(35);
    expect(cells[0].dateKey).toBe('2026-11-30');
    expect(cells[0].inMonth).toBe(false);
    const today = cells.find((cell) => cell.dateKey === '2026-12-24');
    expect(today).toMatchObject({ count: 1, isToday: true, isFuture: false, inMonth: true });
  });
});
