import type { StudyPlanSettings, UserData } from '../types';
import {
  dateKey,
  getRecentDaysActivity,
  getSupportedData,
  isItemComplete,
  startOfDay,
} from './utils';

export const DEFAULT_STUDY_PLAN: StudyPlanSettings = { dailyMinutes: 30, daysPerWeek: 7 };
export const MIN_DAILY_MINUTES = 10;
export const MAX_DAILY_MINUTES = 180;

export interface StudyUnit {
  id: string;
  itemId: string;
  itemTitle: string;
  itemType: 'course' | 'quiz';
  title: string;
  minutes: number;
  href: string;
}

export interface StudyDay {
  date: Date;
  dateKey: string;
  isToday: boolean;
  isStudyDay: boolean;
  units: StudyUnit[];
  minutes: number;
  activityCount: number;
}

export interface StudyPlanSummary {
  settings: StudyPlanSettings;
  today: StudyDay;
  schedule: StudyDay[];
  pendingUnits: StudyUnit[];
  totalPendingUnits: number;
  totalPendingMinutes: number;
  remainingUnits: number;
  remainingMinutes: number;
  todayTargetUnits: number;
  todayCompletedSteps: number;
  todayProgressPercent: number;
  estimatedStudyDays: number;
  estimatedFinishDate: Date | null;
  nextUnit: StudyUnit | null;
}

const WEEKDAY_PLANS: Record<number, number[]> = {
  7: [0, 1, 2, 3, 4, 5, 6],
  6: [0, 1, 2, 3, 4, 5],
  5: [0, 1, 2, 3, 4],
  4: [0, 1, 3, 4],
  3: [0, 2, 4],
  2: [1, 3],
  1: [2],
};

export function normalizeStudyPlan(settings?: Partial<StudyPlanSettings> | null): StudyPlanSettings {
  const dailyRaw = Number(settings?.dailyMinutes);
  const daysRaw = Number(settings?.daysPerWeek);
  const dailyMinutes = Number.isFinite(dailyRaw)
    ? Math.min(MAX_DAILY_MINUTES, Math.max(MIN_DAILY_MINUTES, Math.round(dailyRaw / 5) * 5))
    : DEFAULT_STUDY_PLAN.dailyMinutes;
  const daysPerWeek = Number.isFinite(daysRaw)
    ? Math.min(7, Math.max(1, Math.round(daysRaw)))
    : DEFAULT_STUDY_PLAN.daysPerWeek;
  return { dailyMinutes, daysPerWeek };
}

function studyWeekdays(daysPerWeek: number): Set<number> {
  const plan = WEEKDAY_PLANS[daysPerWeek] ?? WEEKDAY_PLANS[7];
  return new Set(plan);
}

function weekdayIndex(date: Date): number {
  // Monday = 0 ... Sunday = 6.
  return (date.getDay() + 6) % 7;
}

export function buildStudyPlan(
  data: UserData,
  settingsInput?: Partial<StudyPlanSettings> | null,
  now: Date = new Date(),
): StudyPlanSummary {
  const settings = normalizeStudyPlan(settingsInput ?? data.studyPlan);
  const supported = getSupportedData(data);
  const orderedItems = [...supported.items].sort(
    (a, b) => new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime(),
  );

  const pendingUnits: StudyUnit[] = [];
  for (const item of orderedItems) {
    if (isItemComplete(item)) continue;
    if (item.type === 'course') {
      const done = new Set(item.progress.completedLessonIds);
      for (const module of item.modules) {
        for (const lesson of module.lessons) {
          if (done.has(lesson.id)) continue;
          pendingUnits.push({
            id: `${item.id}:${lesson.id}`,
            itemId: item.id,
            itemTitle: item.title,
            itemType: 'course',
            title: lesson.title,
            minutes: Math.max(5, Math.round(Number(lesson.minutes) || 20)),
            href: `/learn/${item.id}?lesson=${encodeURIComponent(lesson.id)}`,
          });
        }
      }
    } else if (item.type === 'quiz') {
      pendingUnits.push({
        id: `${item.id}:quiz`,
        itemId: item.id,
        itemTitle: item.title,
        itemType: 'quiz',
        title: item.title,
        minutes: Math.max(10, Math.round(Number(item.estimatedMinutes) || 15)),
        href: `/learn/${item.id}`,
      });
    }
  }

  const activityCounts = new Map<string, number>();
  for (const event of supported.activity) {
    const key = dateKey(event.at);
    activityCounts.set(key, (activityCounts.get(key) ?? 0) + 1);
  }

  const weekdays = studyWeekdays(settings.daysPerWeek);
  const start = startOfDay(now);
  const schedule: StudyDay[] = [];
  let cursor = 0;
  let studyDaysPlanned = 0;
  let finishDate: Date | null = null;

  // Allocate pending units chronologically. Keep the first 14 days for UI and
  // continue quietly to estimate the finish date.
  const horizon = pendingUnits.length === 0 ? 14 : 3660;
  for (let offset = 0; offset < horizon; offset += 1) {
    const date = new Date(start);
    date.setDate(start.getDate() + offset);
    const key = dateKey(date);
    const isStudyDay = weekdays.has(weekdayIndex(date));
    const dayUnits: StudyUnit[] = [];
    let minutes = 0;
    if (isStudyDay) {
      while (
        cursor < pendingUnits.length &&
        (dayUnits.length === 0 || minutes + pendingUnits[cursor].minutes <= settings.dailyMinutes)
      ) {
        const unit = pendingUnits[cursor];
        cursor += 1;
        dayUnits.push(unit);
        minutes += unit.minutes;
      }
      if (dayUnits.length > 0) {
        studyDaysPlanned += 1;
        if (cursor >= pendingUnits.length && !finishDate) finishDate = date;
      }
    }
    if (offset < 14) {
      schedule.push({
        date,
        dateKey: key,
        isToday: offset === 0,
        isStudyDay,
        units: dayUnits,
        minutes,
        activityCount: activityCounts.get(key) ?? 0,
      });
    }
    if (pendingUnits.length > 0 && cursor >= pendingUnits.length) break;
  }

  const today: StudyDay =
    schedule[0] ?? {
      date: start,
      dateKey: dateKey(start),
      isToday: true,
      isStudyDay: weekdays.has(weekdayIndex(start)),
      units: [],
      minutes: 0,
      activityCount: activityCounts.get(dateKey(start)) ?? 0,
    };
  const todayTargetUnits = today.units.length;
  const todayCompletedSteps = activityCounts.get(dateKey(start)) ?? 0;
  const todayProgressPercent =
    pendingUnits.length === 0
      ? 100
      : !today.isStudyDay
        ? 0
        : todayTargetUnits > 0
          ? Math.min(100, Math.round((todayCompletedSteps / todayTargetUnits) * 100))
          : 0;

  return {
    settings,
    today,
    schedule,
    pendingUnits,
    totalPendingUnits: pendingUnits.length,
    totalPendingMinutes: pendingUnits.reduce((sum, unit) => sum + unit.minutes, 0),
    remainingUnits: pendingUnits.length,
    remainingMinutes: pendingUnits.reduce((sum, unit) => sum + unit.minutes, 0),
    todayTargetUnits,
    todayCompletedSteps,
    todayProgressPercent,
    estimatedStudyDays: studyDaysPlanned,
    estimatedFinishDate: pendingUnits.length === 0 ? null : finishDate,
    nextUnit: pendingUnits[0] ?? null,
  };
}

export interface CalendarCell {
  dateKey: string;
  day: number;
  date: Date;
  count: number;
  isToday: boolean;
  isFuture: boolean;
  inMonth: boolean;
}

/**
 * Monday-first month matrix for the check-in calendar. Leading/trailing cells
 * from adjacent months keep the grid rectangular.
 */
export function buildMonthCalendar(
  activity: { at: string }[],
  year: number,
  monthIndex: number,
  now: Date = new Date(),
): CalendarCell[] {
  const counts = new Map<string, number>();
  for (const event of activity) {
    const key = dateKey(event.at);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const first = new Date(year, monthIndex, 1);
  const todayKey = dateKey(now);
  const leading = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((leading + daysInMonth) / 7) * 7;
  const cells: CalendarCell[] = [];
  for (let index = 0; index < totalCells; index += 1) {
    const dayOffset = index - leading + 1;
    const date = new Date(year, monthIndex, dayOffset);
    const key = dateKey(date);
    cells.push({
      dateKey: key,
      day: date.getDate(),
      date,
      count: counts.get(key) ?? 0,
      isToday: key === todayKey,
      isFuture: date.getTime() > startOfDay(now).getTime(),
      inMonth: date.getMonth() === monthIndex,
    });
  }
  return cells;
}

export interface WeeklyRhythmSummary {
  activeDays: number;
  targetDays: number;
  steps: number;
  minutes: number;
  minutesByDay: Record<string, number>;
  percent: number;
  days: ReturnType<typeof getRecentDaysActivity>;
}

/**
 * Rolling 7-day rhythm for the dashboard sidebar. Minutes are counted from
 * real lesson metadata for lessons completed in the window; other activity
 * kinds still count toward days/steps.
 */
export function getWeeklyRhythm(
  data: UserData,
  now: Date = new Date(),
  locale = 'en-US',
): WeeklyRhythmSummary {
  const supported = getSupportedData(data);
  const days = getRecentDaysActivity(supported.activity, 7, now, locale);
  const activeDays = days.filter((day) => day.count > 0).length;
  const steps = days.reduce((sum, day) => sum + day.count, 0);
  const weekStart = startOfDay(now);
  weekStart.setDate(weekStart.getDate() - 6);
  const startMs = weekStart.getTime();
  const seen = new Set<string>();
  let minutes = 0;
  const minutesByDay: Record<string, number> = {};
  for (const event of [...supported.activity].sort(
    (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
  )) {
    const at = new Date(event.at).getTime();
    if (at < startMs || at > now.getTime()) continue;
    if (event.kind !== 'lesson') continue;
    const item = supported.items.find((entry) => entry.id === event.itemId);
    if (!item || item.type !== 'course') continue;
    const key = `${event.itemId}:${event.unitId ?? event.label}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const module of item.modules) {
      const lesson = module.lessons.find(
        (entry) =>
          (event.unitId ? entry.id === event.unitId : false) || entry.title === event.label,
      );
      if (lesson) {
        const lessonMinutes = Math.max(1, Math.round(Number(lesson.minutes) || 20));
        minutes += lessonMinutes;
        const dayKey = dateKey(new Date(event.at));
        minutesByDay[dayKey] = (minutesByDay[dayKey] ?? 0) + lessonMinutes;
        break;
      }
    }
  }
  const targetDays = normalizeStudyPlan(data.studyPlan).daysPerWeek;
  return {
    activeDays,
    targetDays,
    steps,
    minutes,
    minutesByDay,
    percent: targetDays > 0 ? Math.min(100, Math.round((activeDays / targetDays) * 100)) : 0,
    days,
  };
}

export function monthActivityStats(activity: { at: string }[], year: number, monthIndex: number) {
  const days = new Set<string>();
  let events = 0;
  for (const event of activity) {
    const date = new Date(event.at);
    if (date.getFullYear() === year && date.getMonth() === monthIndex) {
      days.add(dateKey(date));
      events += 1;
    }
  }
  return { activeDays: days.size, events };
}
