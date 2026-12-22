import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb } from './db.mjs';
import { sanitizeContractContext } from './llm-contract.mjs';

export class CommunityError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'CommunityError';
    this.status = status;
    this.code = code;
  }
}

function legacyStoreFile() {
  const dir = process.env.COMMUNITY_DATA_DIR
    ? resolve(process.env.COMMUNITY_DATA_DIR)
    : resolve(dirname(fileURLToPath(import.meta.url)), '..', 'data');
  return join(dir, 'community.json');
}

function parseJsonArray(value) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseJsonObject(value, fallback = {}) {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function rowToRecord(row) {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id || null,
    ownerTokenHash: row.owner_token_hash,
    version: row.version,
    payload: parseJsonObject(row.payload, {}),
    reuseCount: row.reuse_count ?? 0,
    feedback: parseJsonArray(row.feedback),
    reports: parseJsonArray(row.reports),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * One-time best-effort import of the legacy data/community.json file into the
 * SQLite community table. The legacy file is left untouched as a backup.
 */
export function migrateLegacyCommunityStore() {
  const db = getDb();
  const existing = db.prepare('SELECT COUNT(*) AS count FROM community_paths').get();
  if (Number(existing?.count ?? 0) > 0) return;
  const file = legacyStoreFile();
  if (!existsSync(file)) return;
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return;
  }
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.paths)) return;
  const insert = db.prepare(
    `INSERT OR IGNORE INTO community_paths (
      id, owner_user_id, owner_token_hash, version, payload, reuse_count,
      feedback, reports, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const record of parsed.paths) {
    if (!record || typeof record.id !== 'string' || !record.payload) continue;
    insert.run(
      record.id,
      record.ownerUserId ?? null,
      String(record.ownerTokenHash ?? ''),
      Number.isInteger(record.version) ? record.version : 1,
      JSON.stringify(record.payload),
      Number(record.reuseCount ?? 0) || 0,
      JSON.stringify(Array.isArray(record.feedback) ? record.feedback : []),
      JSON.stringify(Array.isArray(record.reports) ? record.reports : []),
      record.createdAt ?? new Date().toISOString(),
      record.updatedAt ?? new Date().toISOString(),
    );
  }
}

function hashToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

function stringValue(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function stringList(value, maxItems, maxLength) {
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const item of value) {
    const text = stringValue(item, maxLength);
    if (text && !out.includes(text)) out.push(text);
    if (out.length >= maxItems) break;
  }
  return out;
}

function sanitizeSources(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry) => entry && typeof entry === 'object' && typeof entry.title === 'string' && entry.title.trim())
    .slice(0, 12)
    .map((entry) => ({
      title: stringValue(entry.title, 200),
      ...(stringValue(entry.url, 2000) ? { url: stringValue(entry.url, 2000) } : {}),
      ...(stringValue(entry.locator, 120) ? { locator: stringValue(entry.locator, 120) } : {}),
      ...(['material', 'public', 'ai'].includes(entry.kind) ? { kind: entry.kind } : {}),
    }));
}

function sanitizeLesson(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || typeof raw.title !== 'string') {
    return null;
  }
  const lesson = {
    id: stringValue(raw.id, 100),
    title: stringValue(raw.title, 200),
    summary: stringValue(raw.summary, 800),
    minutes: Number.isFinite(Number(raw.minutes)) ? Math.max(1, Math.round(Number(raw.minutes))) : 20,
    paragraphs: Array.isArray(raw.paragraphs)
      ? raw.paragraphs.filter((p) => typeof p === 'string').map((p) => p.slice(0, 4000)).slice(0, 40)
      : [],
    practice: stringValue(raw.practice, 1200),
  };
  if (!lesson.id || !lesson.title) return null;
  if (Array.isArray(raw.keyPoints)) lesson.keyPoints = stringList(raw.keyPoints, 12, 300);
  if (Array.isArray(raw.sections)) lesson.sections = raw.sections.slice(0, 12);
  if (Array.isArray(raw.exercises)) lesson.exercises = raw.exercises.slice(0, 12);
  if (Array.isArray(raw.followUpQuestions)) lesson.followUpQuestions = stringList(raw.followUpQuestions, 8, 240);
  if (Array.isArray(raw.sources) && raw.sources.length > 0) lesson.sources = sanitizeSources(raw.sources);
  if (raw.detailLoaded === false) lesson.detailLoaded = false;
  if (raw.detailLoaded === true) lesson.detailLoaded = true;
  if (typeof raw.language === 'string') lesson.language = stringValue(raw.language, 8);
  if (raw.practiceTask && typeof raw.practiceTask === 'object' && !Array.isArray(raw.practiceTask)) {
    const task = raw.practiceTask;
    const title = stringValue(task.title, 160);
    const goal = stringValue(task.goal, 600);
    const steps = stringList(task.steps, 8, 400);
    if (goal && steps.length > 0) {
      const example = stringValue(task.example, 1200);
      const successCriteria = stringList(task.successCriteria, 6, 300);
      lesson.practiceTask = {
        title: title || goal.slice(0, 80),
        goal,
        steps,
        ...(example ? { example } : {}),
        ...(successCriteria.length > 0 ? { successCriteria } : {}),
      };
    }
  }
  return lesson;
}

function sanitizeSharedPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new CommunityError(400, 'invalid_path', 'Path payload must be an object.');
  }
  const contract = sanitizeContractContext(raw.contract);
  if (!contract) throw new CommunityError(400, 'invalid_contract', 'A learning contract is required.');
  const modulesRaw = Array.isArray(raw.modules) ? raw.modules.slice(0, 12) : [];
  const modules = [];
  for (const mod of modulesRaw) {
    if (!mod || typeof mod !== 'object') continue;
    const lessons = Array.isArray(mod.lessons)
      ? mod.lessons.map(sanitizeLesson).filter(Boolean).slice(0, 20)
      : [];
    if (lessons.length === 0) continue;
    modules.push({
      id: stringValue(mod.id, 100) || `module-${modules.length + 1}`,
      title: stringValue(mod.title, 200) || 'Module',
      summary: stringValue(mod.summary, 600),
      lessons,
    });
  }
  if (modules.length === 0) throw new CommunityError(400, 'invalid_path', 'A shared path needs at least one module.');
  const title = stringValue(raw.title, 200);
  if (!title) throw new CommunityError(400, 'invalid_title', 'A shared path needs a title.');
  const language = raw.language === 'zh' ? 'zh' : 'en';
  const materialTitles = stringList(raw.materialTitles, 6, 200);
  const payload = {
    title,
    description: stringValue(raw.description, 1200),
    topic: stringValue(raw.topic, 140) || title,
    level: ['Beginner', 'Intermediate', 'Advanced'].includes(raw.level) ? raw.level : 'Beginner',
    estimatedMinutes: Number.isFinite(Number(raw.estimatedMinutes))
      ? Math.max(10, Math.min(12000, Math.round(Number(raw.estimatedMinutes))))
      : contract.estimatedMinutes,
    tags: stringList(raw.tags, 8, 60),
    language,
    category: stringValue(raw.category, 60) || 'General',
    authorName: stringValue(raw.authorName, 60) || undefined,
    contract: {
      ...contract,
      id: stringValue(raw.contract.id, 80) || `contract-${randomUUID()}`,
      version: 1,
      engine: raw.contract.engine === 'local' ? 'local' : 'llm',
    },
    goalHints: raw.goalHints && typeof raw.goalHints === 'object' ? raw.goalHints : undefined,
    materialTitles: materialTitles.length > 0 ? materialTitles : undefined,
    modules,
  };
  const bytes = Buffer.byteLength(JSON.stringify(payload), 'utf8');
  if (bytes > 500 * 1024) {
    throw new CommunityError(413, 'payload_too_large', 'That shared path is too large.');
  }
  return payload;
}

function buildSummary(record) {
  const payload = record.payload;
  const lessons = payload.modules.reduce((sum, mod) => sum + mod.lessons.length, 0);
  const sources = payload.modules.reduce(
    (sum, mod) => sum + mod.lessons.reduce((inner, lesson) => inner + (lesson.sources?.length ?? 0), 0),
    0,
  );
  const feedback = Array.isArray(record.feedback) ? record.feedback : [];
  return {
    id: record.id,
    version: record.version,
    title: payload.title,
    description: payload.description,
    topic: payload.topic,
    level: payload.level,
    estimatedMinutes: payload.estimatedMinutes,
    tags: payload.tags,
    language: payload.language,
    category: payload.category,
    ...(payload.authorName ? { authorName: payload.authorName } : {}),
    outcomeStatement: payload.contract.outcomeStatement,
    modulesCount: payload.modules.length,
    lessonsCount: lessons,
    sourcesCount: sources + (payload.materialTitles?.length ?? 0),
    materialTitles: payload.materialTitles ?? [],
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    reuseCount: record.reuseCount ?? 0,
    feedbackCount: feedback.length,
    completionCount: feedback.filter((entry) => entry.completed).length,
    capstonePassRate:
      feedback.filter((entry) => entry.capstone === 'passed' || entry.capstone === 'failed').length > 0
        ? Math.round(
            (feedback.filter((entry) => entry.capstone === 'passed').length /
              feedback.filter((entry) => entry.capstone === 'passed' || entry.capstone === 'failed').length) *
              100,
          )
        : null,
  };
}

function summarizeFeedback(feedback) {
  const all = Array.isArray(feedback) ? feedback : [];
  const difficulty = { 'too-easy': 0, matched: 0, 'too-hard': 0 };
  const time = { shorter: 0, matched: 0, longer: 0 };
  const capstone = { passed: 0, failed: 0, 'not-yet': 0 };
  const clarity = [];
  for (const entry of all) {
    if (entry.difficulty in difficulty) difficulty[entry.difficulty] += 1;
    if (entry.time in time) time[entry.time] += 1;
    if (entry.capstone in capstone) capstone[entry.capstone] += 1;
    if (Number.isFinite(entry.clarity)) clarity.push(entry.clarity);
  }
  return {
    count: all.length,
    completedCount: all.filter((entry) => entry.completed).length,
    difficulty,
    time,
    capstone,
    clarityAvg:
      clarity.length > 0 ? Math.round((clarity.reduce((a, b) => a + b, 0) / clarity.length) * 10) / 10 : null,
    recent: all.slice(-8).reverse().map((entry) => ({
      version: entry.version,
      reused: Boolean(entry.reused),
      completed: Boolean(entry.completed),
      difficulty: entry.difficulty,
      time: entry.time,
      clarity: entry.clarity,
      capstone: entry.capstone,
      ...(entry.background ? { background: entry.background } : {}),
      ...(entry.comment ? { comment: entry.comment } : {}),
      createdAt: entry.createdAt,
    })),
  };
}

function requireRecord(id) {
  migrateLegacyCommunityStore();
  const row = getDb().prepare('SELECT * FROM community_paths WHERE id = ?').get(id);
  if (!row) throw new CommunityError(404, 'not_found', 'That shared path could not be found.');
  return { record: rowToRecord(row) };
}

function verifyOwner(record, token, userId = null) {
  const tokenValid = Boolean(token) && hashToken(token) === record.ownerTokenHash;
  const userValid = Boolean(userId) && Boolean(record.ownerUserId) && record.ownerUserId === userId;
  if (!tokenValid && !userValid) {
    throw new CommunityError(403, 'forbidden', 'Only the author can change this shared path.');
  }
}

export function listSharedPaths(query = '') {
  migrateLegacyCommunityStore();
  const rows = getDb()
    .prepare('SELECT * FROM community_paths ORDER BY updated_at DESC LIMIT 2000')
    .all();
  const q = String(query ?? '').trim().toLowerCase();
  return rows
    .map((row) => rowToRecord(row))
    .map((record) => ({ record, summary: buildSummary(record) }))
    .filter(({ summary }) => {
      if (!q) return true;
      return [
        summary.title,
        summary.description,
        summary.topic,
        summary.outcomeStatement,
        summary.authorName ?? '',
        summary.tags.join(' '),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    })
    .sort((a, b) => new Date(b.record.updatedAt).getTime() - new Date(a.record.updatedAt).getTime())
    .slice(0, 60)
    .map(({ summary }) => summary);
}

export function getSharedPath(id) {
  const { record } = requireRecord(id);
  return {
    ...buildSummary(record),
    contract: record.payload.contract,
    modules: record.payload.modules,
    feedback: summarizeFeedback(record.feedback),
  };
}

export function publishPath(input, options = {}) {
  migrateLegacyCommunityStore();
  const payload = sanitizeSharedPayload(input?.path ?? input);
  const authorName = stringValue(input?.authorName ?? input?.path?.authorName, 60) || undefined;
  if (authorName) payload.authorName = authorName;
  const ownerToken = randomBytes(24).toString('hex');
  const now = new Date().toISOString();
  const record = {
    id: `path-${randomUUID()}`,
    ownerTokenHash: hashToken(ownerToken),
    ...(options?.ownerUserId ? { ownerUserId: String(options.ownerUserId) } : {}),
    version: 1,
    createdAt: now,
    updatedAt: now,
    reuseCount: 0,
    feedback: [],
    reports: [],
    payload,
  };
  const db = getDb();
  const count = Number(
    db.prepare('SELECT COUNT(*) AS count FROM community_paths').get()?.count ?? 0,
  );
  if (count >= 2000) {
    throw new CommunityError(507, 'store_full', 'The shared path library is full.');
  }
  db.prepare(
    `INSERT INTO community_paths (
      id, owner_user_id, owner_token_hash, version, payload, reuse_count,
      feedback, reports, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    record.id,
    record.ownerUserId ?? null,
    record.ownerTokenHash,
    record.version,
    JSON.stringify(record.payload),
    record.reuseCount,
    JSON.stringify(record.feedback),
    JSON.stringify(record.reports),
    record.createdAt,
    record.updatedAt,
  );
  return { ...buildSummary(record), ownerToken };
}

export function updateSharedPath(id, ownerToken, input, options = {}) {
  const { record } = requireRecord(id);
  verifyOwner(record, ownerToken, options?.userId ?? null);
  const payload = sanitizeSharedPayload(input?.path ?? input);
  const authorName = stringValue(input?.authorName ?? input?.path?.authorName, 60) || undefined;
  if (authorName) payload.authorName = authorName;
  record.payload = payload;
  record.version += 1;
  record.updatedAt = new Date().toISOString();
  getDb()
    .prepare('UPDATE community_paths SET payload = ?, version = ?, updated_at = ? WHERE id = ?')
    .run(JSON.stringify(record.payload), record.version, record.updatedAt, id);
  return buildSummary(record);
}

export function deleteSharedPath(id, ownerToken, options = {}) {
  const { record } = requireRecord(id);
  verifyOwner(record, ownerToken, options?.userId ?? null);
  getDb().prepare('DELETE FROM community_paths WHERE id = ?').run(id);
  return { id };
}

export function incrementPathReuse(id) {
  const { record } = requireRecord(id);
  record.reuseCount = (record.reuseCount ?? 0) + 1;
  getDb()
    .prepare('UPDATE community_paths SET reuse_count = ? WHERE id = ?')
    .run(record.reuseCount, id);
  return { reuseCount: record.reuseCount };
}

export function addPathFeedback(id, input, options = {}) {
  const { record } = requireRecord(id);
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new CommunityError(400, 'invalid_feedback', 'Feedback must be an object.');
  }
  const difficulty = ['too-easy', 'matched', 'too-hard'].includes(input.difficulty) ? input.difficulty : 'matched';
  const time = ['shorter', 'matched', 'longer'].includes(input.time) ? input.time : 'matched';
  const capstone = ['passed', 'failed', 'not-yet'].includes(input.capstone) ? input.capstone : 'not-yet';
  const clarity = Math.min(5, Math.max(1, Math.round(Number(input.clarity) || 3)));
  const entry = {
    id: `feedback-${randomUUID()}`,
    ...(options?.userId ? { userId: String(options.userId) } : {}),
    version: Number.isInteger(Number(input.version)) ? Math.max(1, Number(input.version)) : record.version,
    reused: Boolean(input.reused),
    completed: Boolean(input.completed),
    difficulty,
    time,
    clarity,
    capstone,
    ...(stringValue(input.background, 200) ? { background: stringValue(input.background, 200) } : {}),
    ...(stringValue(input.comment, 1000) ? { comment: stringValue(input.comment, 1000) } : {}),
    createdAt: new Date().toISOString(),
  };
  if (!Array.isArray(record.feedback)) record.feedback = [];
  if (record.feedback.length >= 500) throw new CommunityError(429, 'too_many_feedback', 'This path has too much feedback.');
  record.feedback.push(entry);
  getDb()
    .prepare('UPDATE community_paths SET feedback = ? WHERE id = ?')
    .run(JSON.stringify(record.feedback), id);
  return summarizeFeedback(record.feedback);
}

export function reportSharedPath(id, reason, options = {}) {
  const { record } = requireRecord(id);
  if (!Array.isArray(record.reports)) record.reports = [];
  record.reports.push({
    at: new Date().toISOString(),
    ...(options?.userId ? { userId: String(options.userId) } : {}),
    reason: stringValue(reason, 300) || 'reported',
  });
  getDb()
    .prepare('UPDATE community_paths SET reports = ? WHERE id = ?')
    .run(JSON.stringify(record.reports), id);
  return { ok: true };
}
