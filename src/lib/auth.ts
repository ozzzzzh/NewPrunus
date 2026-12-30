import type { AuthUser } from '../types';

const PROFILE_KEY = 'skilltrail.v1.profile';

/** Cached profile for offline boot; the real session lives in an HttpOnly cookie. */
export function loadCachedUser(): AuthUser | null {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (
      typeof record.id !== 'string' ||
      typeof record.name !== 'string' ||
      typeof record.email !== 'string' ||
      typeof record.createdAt !== 'string'
    ) {
      return null;
    }
    return {
      id: record.id,
      name: record.name,
      email: record.email,
      ...(typeof record.avatar === 'string' || record.avatar === null
        ? { avatar: record.avatar }
        : {}),
      createdAt: record.createdAt,
      ...(typeof record.emailVerified === 'boolean'
        ? { emailVerified: record.emailVerified }
        : {}),
      ...(typeof record.role === 'string' ? { role: record.role } : {}),
    };
  } catch {
    return null;
  }
}

export function saveCachedUser(user: AuthUser): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(user));
  } catch {
    // Offline profile caching is best-effort; the server session still works.
  }
}

export function clearCachedUser(): void {
  try {
    window.localStorage.removeItem(PROFILE_KEY);
  } catch {
    // Ignore storage failures.
  }
}
