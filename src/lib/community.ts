import type {
  CourseItem,
  LessonSource,
  PathFeedbackInput,
  PathFeedbackSummary,
  SharedPath,
  SharedPathSummary,
} from '../types';
import { uid } from './utils';

export interface OwnerAccess {
  communityId: string;
  token: string;
  version: number;
}

const OWNER_KEY = 'skilltrail.v1.community.owners';

function readOwnerMap(): Record<string, OwnerAccess> {
  try {
    const raw = localStorage.getItem(OWNER_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, OwnerAccess>)
      : {};
  } catch {
    return {};
  }
}

export function getOwnerAccess(itemId: string): OwnerAccess | null {
  return readOwnerMap()[itemId] ?? null;
}

export function saveOwnerAccess(itemId: string, access: OwnerAccess): void {
  try {
    const map = readOwnerMap();
    map[itemId] = access;
    localStorage.setItem(OWNER_KEY, JSON.stringify(map));
  } catch {
    // Best-effort local persistence; the share still works in this session.
  }
}

export function removeOwnerAccess(itemId: string): void {
  try {
    const map = readOwnerMap();
    delete map[itemId];
    localStorage.setItem(OWNER_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage failures.
  }
}

export class CommunityClientError extends Error {
  code: string;
  status: number;
  constructor(message: string, code = 'community_error', status = 0) {
    super(message);
    this.name = 'CommunityClientError';
    this.code = code;
    this.status = status;
  }
}

async function requestCommunity<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 20_000,
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    });
  } catch {
    throw new CommunityClientError('Could not reach the shared library.', 'network_error', 0);
  } finally {
    window.clearTimeout(timer);
  }
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    const record = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
    const error = record && record.error && typeof record.error === 'object'
      ? (record.error as Record<string, unknown>)
      : null;
    throw new CommunityClientError(
      typeof error?.message === 'string' ? error.message : `Shared library error (HTTP ${response.status}).`,
      typeof error?.code === 'string' ? error.code : 'community_error',
      response.status,
    );
  }
  return data as T;
}

function sanitizeSourcesForShare(sources: LessonSource[] | undefined): LessonSource[] | undefined {
  if (!sources?.length) return undefined;
  return sources.map((source) => ({
    title: source.title,
    ...(source.url ? { url: source.url } : {}),
    ...(source.locator ? { locator: source.locator } : {}),
    ...(source.kind ? { kind: source.kind } : {}),
  }));
}

/** Strip all personal learning data before a course leaves the browser. */
export function buildSharedPathPayload(item: CourseItem): Record<string, unknown> {
  if (!item.outcomeContract) {
    throw new CommunityClientError('This course has no learning contract, so it cannot be shared yet.', 'missing_contract', 0);
  }
  return {
    title: item.title,
    description: item.description,
    topic: item.topic,
    level: item.level,
    estimatedMinutes: item.estimatedMinutes,
    tags: item.tags,
    language: item.language,
    category: item.category,
    contract: item.outcomeContract,
    goalHints: item.goalHints,
    materialTitles: item.materials?.map((material) => material.title) ?? [],
    modules: item.modules.map((mod) => ({
      id: mod.id,
      title: mod.title,
      summary: mod.summary,
      lessons: mod.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        summary: lesson.summary,
        minutes: lesson.minutes,
        ...(lesson.keyPoints?.length ? { keyPoints: lesson.keyPoints } : {}),
        ...(lesson.sections?.length ? { sections: lesson.sections } : {}),
        paragraphs: lesson.paragraphs,
        practice: lesson.practice,
        ...(lesson.practiceTask ? { practiceTask: lesson.practiceTask } : {}),
        ...(lesson.exercises?.length ? { exercises: lesson.exercises } : {}),
        ...(lesson.followUpQuestions?.length ? { followUpQuestions: lesson.followUpQuestions } : {}),
        ...(lesson.sources?.length ? { sources: sanitizeSourcesForShare(lesson.sources) } : {}),
        ...(lesson.detailLoaded === false ? { detailLoaded: false } : {}),
        ...(lesson.detailLoaded === true ? { detailLoaded: true } : {}),
      })),
    })),
  };
}

export async function listSharedPaths(query = ''): Promise<SharedPathSummary[]> {
  const suffix = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
  const data = await requestCommunity<{ paths: SharedPathSummary[] }>(`/api/community/paths${suffix}`);
  return Array.isArray(data.paths) ? data.paths : [];
}

export async function getSharedPath(id: string): Promise<SharedPath> {
  return requestCommunity<SharedPath>(`/api/community/paths/${encodeURIComponent(id)}`);
}

export async function publishCoursePath(
  item: CourseItem,
  authorName?: string,
): Promise<{ id: string; ownerToken: string; version: number }> {
  const payload = buildSharedPathPayload(item);
  return requestCommunity<{ id: string; ownerToken: string; version: number }>('/api/community/paths', {
    method: 'POST',
    body: JSON.stringify({ path: payload, authorName: authorName?.trim() || undefined }),
  });
}

export async function updateCommunityPath(
  id: string,
  token: string,
  item: CourseItem,
  authorName?: string,
): Promise<SharedPathSummary> {
  const payload = buildSharedPathPayload(item);
  return requestCommunity<SharedPathSummary>(`/api/community/paths/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'x-owner-token': token },
    body: JSON.stringify({ path: payload, authorName: authorName?.trim() || undefined }),
  });
}

export async function unpublishCommunityPath(id: string, token: string): Promise<{ id: string }> {
  return requestCommunity<{ id: string }>(`/api/community/paths/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'x-owner-token': token },
  });
}

export async function recordSharedPathReuse(id: string): Promise<void> {
  await requestCommunity<{ reuseCount: number }>(`/api/community/paths/${encodeURIComponent(id)}/reuse`, {
    method: 'POST',
  });
}

export async function submitPathFeedback(
  id: string,
  feedback: PathFeedbackInput,
): Promise<{ feedback: PathFeedbackSummary }> {
  return requestCommunity<{ feedback: PathFeedbackSummary }>(
    `/api/community/paths/${encodeURIComponent(id)}/feedback`,
    { method: 'POST', body: JSON.stringify(feedback) },
  );
}

export async function reportSharedPath(id: string, reason: string): Promise<void> {
  await requestCommunity<{ ok: boolean }>(`/api/community/paths/${encodeURIComponent(id)}/report`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function cloneSharedPath(shared: SharedPath): CourseItem {
  const now = new Date().toISOString();
  const modules = JSON.parse(JSON.stringify(shared.modules)) as CourseItem['modules'];
  return {
    id: uid('course'),
    type: 'course',
    topic: shared.topic,
    title: shared.title,
    description: shared.description,
    level: shared.level,
    estimatedMinutes: shared.estimatedMinutes,
    tags: [...shared.tags],
    packId: 'community',
    category: shared.category,
    language: shared.language,
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    modules,
    progress: { completedLessonIds: [] },
    outcomeContract: shared.contract,
    origin: {
      communityId: shared.id,
      version: shared.version,
      ...(shared.authorName ? { authorName: shared.authorName } : {}),
      reusedAt: now,
    },
  };
}
