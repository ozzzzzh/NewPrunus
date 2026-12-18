import type { ActivityEvent, AuthUser, LearningItem, UserData } from '../types';

export interface StoredUser extends AuthUser {
  salt: string;
  passwordHash: string;
}

const PREFIX = 'skilltrail.v1';
const KEYS = {
  users: `${PREFIX}.users`,
  session: `${PREFIX}.session`,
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
  const raw = storage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota or privacy-mode errors should not crash the UI.
  }
}

/* ---------------------------------- Users --------------------------------- */

export function loadUsers(): StoredUser[] {
  const value = readJson<unknown>(KEYS.users, []);
  return Array.isArray(value) ? (value as StoredUser[]) : [];
}

export function saveUsers(users: StoredUser[]): void {
  writeJson(KEYS.users, users);
}

export function findUserByEmail(email: string): StoredUser | undefined {
  const normalized = email.trim().toLowerCase();
  return loadUsers().find((user) => user.email === normalized);
}

/* --------------------------------- Session -------------------------------- */

export function getSessionUserId(): string | null {
  const value = readJson<string | null>(KEYS.session, null);
  return typeof value === 'string' && value !== GUEST_ID ? value : null;
}

export function setSessionUserId(userId: string | null): void {
  const storage = getStorage();
  if (!storage) return;
  if (userId) writeJson(KEYS.session, userId);
  else storage.removeItem(KEYS.session);
}

/* ---------------------------------- Data ---------------------------------- */

export function loadUserData(userId: string): UserData {
  const raw = readJson<Partial<UserData> | null>(KEYS.data(userId), null);
  if (!raw || !Array.isArray(raw.items)) return emptyData();
  return {
    items: raw.items as LearningItem[],
    activity: Array.isArray(raw.activity) ? (raw.activity as ActivityEvent[]) : [],
  };
}

export function saveUserData(userId: string, data: UserData): void {
  writeJson(KEYS.data(userId), data);
}

export function hasUserData(userId: string): boolean {
  const storage = getStorage();
  return storage ? storage.getItem(KEYS.data(userId)) !== null : false;
}

export function clearUserData(userId: string): void {
  const storage = getStorage();
  if (storage) storage.removeItem(KEYS.data(userId));
}

/** Merge guest work into an account without duplicating items or events. */
export function mergeUserData(base: UserData, extra: UserData): UserData {
  if (extra.items.length === 0 && extra.activity.length === 0) return base;

  const itemIds = new Set(base.items.map((item) => item.id));
  const eventIds = new Set(base.activity.map((event) => event.id));

  return {
    items: [...base.items, ...extra.items.filter((item) => !itemIds.has(item.id))],
    activity: [
      ...base.activity,
      ...extra.activity.filter((event) => !eventIds.has(event.id)),
    ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()),
  };
}
