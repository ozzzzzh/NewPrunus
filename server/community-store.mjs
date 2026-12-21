import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sanitizeContractContext } from './llm-contract.mjs';

const STORE_VERSION = 1;

export class CommunityError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'CommunityError';
    this.status = status;
    this.code = code;
  }
}

function storeFile() {
  const dir = process.env.COMMUNITY_DATA_DIR
    ? resolve(process.env.COMMUNITY_DATA_DIR)
    : resolve(dirname(fileURLToPath(import.meta.url)), '..', 'data');
  return join(dir, 'community.json');
}

function loadStore() {
  const file = storeFile();
  if (!existsSync(file)) return { version: STORE_VERSION, paths: [] };
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.paths)) {
      return { version: STORE_VERSION, paths: [] };
    }
    return { version: STORE_VERSION, paths: parsed.paths };
  } catch {
    return { version: STORE_VERSION, paths: [] };
  }
}

function saveStore(store) {
  const file = storeFile();
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
  renameSync(tmp, file);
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
  const store = loadStore();
  const record = store.paths.find((entry) => entry.id === id);
  if (!record) throw new CommunityError(404, 'not_found', 'That shared path could not be found.');
  return { store, record };
}

function verifyOwner(record, token) {
  if (!token || hashToken(token) !== record.ownerTokenHash) {
    throw new CommunityError(403, 'forbidden', 'Only the author can change this shared path.');
  }
}

export function listSharedPaths(query = '') {
  const store = loadStore();
  const q = String(query ?? '').trim().toLowerCase();
  return store.paths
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

export function publishPath(input) {
  const payload = sanitizeSharedPayload(input?.path ?? input);
  const authorName = stringValue(input?.authorName ?? input?.path?.authorName, 60) || undefined;
  if (authorName) payload.authorName = authorName;
  const ownerToken = randomBytes(24).toString('hex');
  const now = new Date().toISOString();
  const record = {
    id: `path-${randomUUID()}`,
    ownerTokenHash: hashToken(ownerToken),
    version: 1,
    createdAt: now,
    updatedAt: now,
    reuseCount: 0,
    feedback: [],
    reports: [],
    payload,
  };
  const store = loadStore();
  if (store.paths.length >= 2000) {
    throw new CommunityError(507, 'store_full', 'The shared path library is full.');
  }
  store.paths.push(record);
  saveStore(store);
  return { ...buildSummary(record), ownerToken };
}

export function updateSharedPath(id, ownerToken, input) {
  const { store, record } = requireRecord(id);
  verifyOwner(record, ownerToken);
  const payload = sanitizeSharedPayload(input?.path ?? input);
  const authorName = stringValue(input?.authorName ?? input?.path?.authorName, 60) || undefined;
  if (authorName) payload.authorName = authorName;
  record.payload = payload;
  record.version += 1;
  record.updatedAt = new Date().toISOString();
  saveStore(store);
  return buildSummary(record);
}

export function deleteSharedPath(id, ownerToken) {
  const { store, record } = requireRecord(id);
  verifyOwner(record, ownerToken);
  store.paths = store.paths.filter((entry) => entry.id !== id);
  saveStore(store);
  return { id };
}

export function incrementPathReuse(id) {
  const { store, record } = requireRecord(id);
  record.reuseCount = (record.reuseCount ?? 0) + 1;
  saveStore(store);
  return { reuseCount: record.reuseCount };
}

export function addPathFeedback(id, input) {
  const { store, record } = requireRecord(id);
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new CommunityError(400, 'invalid_feedback', 'Feedback must be an object.');
  }
  const difficulty = ['too-easy', 'matched', 'too-hard'].includes(input.difficulty) ? input.difficulty : 'matched';
  const time = ['shorter', 'matched', 'longer'].includes(input.time) ? input.time : 'matched';
  const capstone = ['passed', 'failed', 'not-yet'].includes(input.capstone) ? input.capstone : 'not-yet';
  const clarity = Math.min(5, Math.max(1, Math.round(Number(input.clarity) || 3)));
  const entry = {
    id: `feedback-${randomUUID()}`,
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
  saveStore(store);
  return summarizeFeedback(record.feedback);
}

export function reportSharedPath(id, reason) {
  const { store, record } = requireRecord(id);
  if (!Array.isArray(record.reports)) record.reports = [];
  record.reports.push({
    at: new Date().toISOString(),
    reason: stringValue(reason, 300) || 'reported',
  });
  saveStore(store);
  return { ok: true };
}
