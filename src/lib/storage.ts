import type { ActivityEvent, LearningItem, UserData } from '../types';

export type StorageWriteFailure = 'unavailable' | 'quota' | 'unknown';
export type StorageWriteResult = { ok: true } | { ok: false; reason: StorageWriteFailure };

const PREFIX = 'skilltrail.v1';
export const STORAGE_SCHEMA_VERSION = 2;
const KEYS = {
  data: (userId: string) => `${PREFIX}.data.${userId}`,
};

export const GUEST_ID = 'guest';

export function emptyData(): UserData {
  return { items: [], activity: [] };
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    // Storage can be blocked by browser privacy settings; the app still works in memory.
  }
  return null;
}

function readJson<T>(key: string, fallback: T): T {
  const storage = getStorage();
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return fallback;
  }
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): StorageWriteResult {
  const storage = getStorage();
  if (!storage) return { ok: false, reason: 'unavailable' };
  try {
    storage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (error) {
    const name = typeof error === 'object' && error && 'name' in error ? String((error as { name: unknown }).name) : '';
    const code = typeof error === 'object' && error && 'code' in error ? Number((error as { code: unknown }).code) : 0;
    if (
      name === 'QuotaExceededError' ||
      name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      code === 22 ||
      code === 1014
    ) {
      return { ok: false, reason: 'quota' };
    }
    return { ok: false, reason: 'unknown' };
  }
}

/* ---------------------------------- Data ---------------------------------- */

const LEARNING_TYPES = new Set(['course', 'roadmap', 'guide', 'quiz']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function hasStringArray(record: Record<string, unknown>, key: string): boolean {
  const value = record[key];
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

/**
 * Shared structural validation for persisted and imported workspaces. Items that
 * no longer match the schema are dropped instead of crashing every page that
 * tries to read their progress or content arrays.
 */
export function normalizeStoredData(raw: unknown): UserData {
  if (!isRecord(raw)) return emptyData();

  const items = Array.isArray(raw.items)
    ? (raw.items.filter(isStoredLearningItem) as LearningItem[])
    : [];
  const activity = Array.isArray(raw.activity)
    ? (raw.activity.filter(isStoredActivity) as ActivityEvent[])
    : [];
  let studyPlan: UserData['studyPlan'];
  if (isRecord(raw.studyPlan)) {
    const dailyMinutes = Number(raw.studyPlan.dailyMinutes);
    const daysPerWeek = Number(raw.studyPlan.daysPerWeek);
    if (Number.isFinite(dailyMinutes) && Number.isFinite(daysPerWeek)) {
      studyPlan = {
        dailyMinutes: Math.min(240, Math.max(10, Math.round(dailyMinutes / 5) * 5)),
        daysPerWeek: Math.min(7, Math.max(1, Math.round(daysPerWeek))),
      };
    }
  }
  return { items, activity, ...(studyPlan ? { studyPlan } : {}) };
}

function isStoredLearningItem(value: unknown): value is LearningItem {
  if (!isRecord(value)) return false;
  if (typeof value.id !== 'string' || !value.id) return false;
  if (typeof value.title !== 'string') return false;
  if (!LEARNING_TYPES.has(String(value.type))) return false;
  if (!isRecord(value.progress)) return false;

  switch (value.type) {
    case 'course': {
      if (!Array.isArray(value.modules)) return false;
      if (!hasStringArray(value.progress, 'completedLessonIds')) return false;
      return value.modules.every(
        (module) =>
          isRecord(module) &&
          typeof module.id === 'string' &&
          typeof module.title === 'string' &&
          Array.isArray(module.lessons) &&
          module.lessons.every(
            (lesson) =>
              isRecord(lesson) &&
              typeof lesson.id === 'string' &&
              typeof lesson.title === 'string' &&
              Array.isArray(lesson.paragraphs),
          ),
      );
    }
    case 'roadmap': {
      if (!Array.isArray(value.stages) || !Array.isArray(value.nodes)) return false;
      if (!hasStringArray(value.progress, 'completedNodeIds')) return false;
      return (
        value.stages.every((stage) => isRecord(stage) && typeof stage.id === 'string') &&
        value.nodes.every(
          (node) =>
            isRecord(node) &&
            typeof node.id === 'string' &&
            typeof node.title === 'string' &&
            Array.isArray(node.resources),
        )
      );
    }
    case 'guide': {
      if (!Array.isArray(value.sections) || !Array.isArray(value.outcomes)) return false;
      if (!hasStringArray(value.progress, 'readSectionIds')) return false;
      return value.sections.every(
        (section) =>
          isRecord(section) &&
          typeof section.id === 'string' &&
          typeof section.title === 'string' &&
          Array.isArray(section.paragraphs) &&
          Array.isArray(section.bullets),
      );
    }
    case 'quiz': {
      if (!Array.isArray(value.questions) || typeof value.passScore !== 'number') return false;
      if (typeof value.progress.attempts !== 'number') return false;
      return value.questions.every(
        (question) =>
          isRecord(question) &&
          typeof question.id === 'string' &&
          typeof question.question === 'string' &&
          Array.isArray(question.options) &&
          typeof question.answerIndex === 'number',
      );
    }
    default:
      return false;
  }
}

function isStoredActivity(value: unknown): value is ActivityEvent {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.kind === 'string' &&
    typeof value.label === 'string' &&
    typeof value.itemId === 'string' &&
    typeof value.at === 'string'
  );
}

/**
 * Stored format (v2+): `{ version, items, activity }`.
 * Legacy workspaces stored `{ items, activity }` directly; both are accepted and
 * normalized on read. Future versions are read best-effort with the same guard.
 */
export function loadUserData(userId: string): UserData {
  const raw = readJson<unknown>(KEYS.data(userId), null);
  if (!isRecord(raw)) return emptyData();
  return normalizeStoredData(raw);
}

export function saveUserData(userId: string, data: UserData): StorageWriteResult {
  return writeJson(KEYS.data(userId), {
    version: STORAGE_SCHEMA_VERSION,
    items: data.items,
    activity: data.activity,
    ...(data.studyPlan ? { studyPlan: data.studyPlan } : {}),
  });
}

export function hasUserData(userId: string): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    return storage.getItem(KEYS.data(userId)) !== null;
  } catch {
    return false;
  }
}

export function clearUserData(userId: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(KEYS.data(userId));
  } catch {
    // Nothing else to do when storage is blocked.
  }
}

/** Merge guest work into an account without duplicating items or events. */
export function mergeUserData(base: UserData, extra: UserData): UserData {
  if (extra.items.length === 0 && extra.activity.length === 0 && !extra.studyPlan) return base;

  const itemIds = new Set(base.items.map((item) => item.id));
  const eventIds = new Set(base.activity.map((event) => event.id));

  return {
    ...base,
    items: [...base.items, ...extra.items.filter((item) => !itemIds.has(item.id))],
    activity: [
      ...base.activity,
      ...extra.activity.filter((event) => !eventIds.has(event.id)),
    ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()),
    ...((base.studyPlan ?? extra.studyPlan)
      ? { studyPlan: base.studyPlan ?? extra.studyPlan }
      : {}),
  };
}

function itemTimestamp(item: LearningItem): number {
  const raw = item.updatedAt || item.lastAccessedAt || item.createdAt || '';
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Sync merge: for the same item keep the copy with the newer updatedAt, while
 * retaining items that only exist on one side. Used when local cache and the
 * server disagree (for example after a conflict or an offline edit).
 */
export function mergeUserDataLatest(base: UserData, extra: UserData): UserData {
  if (extra.items.length === 0 && extra.activity.length === 0 && !extra.studyPlan) return base;
  const extraById = new Map(extra.items.map((item) => [item.id, item]));
  const mergedItems = base.items.map((item) => {
    const incoming = extraById.get(item.id);
    if (!incoming) return item;
    extraById.delete(item.id);
    return itemTimestamp(incoming) > itemTimestamp(item) ? incoming : item;
  });
  const baseIds = new Set(base.items.map((item) => item.id));
  for (const item of extra.items) {
    if (!baseIds.has(item.id)) mergedItems.push(item);
  }
  const activityById = new Map<string, ActivityEvent>();
  for (const event of [...base.activity, ...extra.activity]) {
    const existing = activityById.get(event.id);
    if (!existing || new Date(event.at).getTime() > new Date(existing.at).getTime()) {
      activityById.set(event.id, event);
    }
  }
  return {
    ...base,
    items: mergedItems,
    activity: [...activityById.values()].sort(
      (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
    ),
    ...((base.studyPlan ?? extra.studyPlan)
      ? { studyPlan: base.studyPlan ?? extra.studyPlan }
      : {}),
  };
}
