import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let envLoaded = false;

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
export const CATEGORIES = [
  'Development',
  'Data & AI',
  'Infrastructure',
  'Security',
  'Search & Growth',
  'General',
];
export const LEARNING_TYPES = ['course', 'roadmap', 'guide', 'quiz'];
export const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
export const DEFAULT_MODEL = 'gpt-4o-mini';

/* ---------------------------------- Errors --------------------------------- */

export class LlmOutputError extends Error {
  constructor(message) {
    super(message);
    this.name = 'LlmOutputError';
  }
}

export class LlmServiceError extends Error {
  constructor(message, { code = 'llm_error', status = 502 } = {}) {
    super(message);
    this.name = 'LlmServiceError';
    this.code = code;
    this.status = status;
  }
}

/* ----------------------------------- Env ----------------------------------- */

function parseEnvValue(raw) {
  const value = raw.trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    const inner = value.slice(1, -1);
    return value.startsWith('"') ? inner.replace(/\\n/g, '\n') : inner;
  }
  const commentIndex = value.indexOf(' #');
  return (commentIndex >= 0 ? value.slice(0, commentIndex) : value).trim();
}

/**
 * Load .env from the project root without overriding variables that were
 * already provided by the process environment (useful for tests and deploys).
 */
export function loadEnv() {
  if (envLoaded) return;
  envLoaded = true;

  const envPath = join(PROJECT_ROOT, '.env');
  if (!existsSync(envPath)) return;

  let content = '';
  try {
    content = readFileSync(envPath, 'utf8');
  } catch {
    return;
  }

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const equals = trimmed.indexOf('=');
    if (equals <= 0) continue;
    const key = trimmed.slice(0, equals).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    if (process.env[key] !== undefined) continue;
    process.env[key] = parseEnvValue(trimmed.slice(equals + 1));
  }
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function hostOf(value) {
  try {
    return new URL(value).host;
  } catch {
    return null;
  }
}

function intFromEnv(name, fallback, min, max) {
  const parsed = Number(process.env[name]);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function floatFromEnv(name, fallback, min, max) {
  const parsed = Number(process.env[name]);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function parseExtraHeaders(raw) {
  if (!raw || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const headers = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && key.trim()) headers[key.trim()] = value;
    }
    return headers;
  } catch {
    return {};
  }
}

export function getLlmConfig() {
  loadEnv();

  const apiKey = (process.env.LLM_API_KEY ?? '').trim();
  const rawBaseUrl = (process.env.LLM_BASE_URL ?? DEFAULT_BASE_URL).trim();
  const baseUrl = rawBaseUrl.replace(/\/+$/, '');
  const model = (process.env.LLM_MODEL ?? DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  const timeoutMs = intFromEnv('LLM_TIMEOUT_MS', 120_000, 5_000, 180_000);
  const temperature = floatFromEnv('LLM_TEMPERATURE', 0.4, 0, 2);
  const maxTokens = intFromEnv('LLM_MAX_TOKENS', 4500, 256, 16_000);
  const jsonMode = (process.env.LLM_JSON_MODE ?? 'on').trim().toLowerCase() !== 'off';
  const extraHeaders = parseExtraHeaders(process.env.LLM_EXTRA_HEADERS);
  const researchEnabled =
    (process.env.RESEARCH_ENABLED ?? 'on').trim().toLowerCase() !== 'off';
  const researchTimeoutMs = intFromEnv('RESEARCH_TIMEOUT_MS', 7000, 1500, 20_000);
  const researchMaxSources = intFromEnv('RESEARCH_MAX_SOURCES', 4, 1, 6);
  const configured = Boolean(apiKey) && isHttpUrl(baseUrl);

  return {
    apiKey,
    baseUrl,
    model,
    timeoutMs,
    temperature,
    maxTokens,
    jsonMode,
    extraHeaders,
    configured,
    researchEnabled,
    researchTimeoutMs,
    researchMaxSources,
  };
}

/** Safe to expose to the browser: never includes the API key or base URL path. */
export function getLlmStatus() {
  const config = getLlmConfig();
  return {
    configured: config.configured,
    engine: config.configured ? 'llm' : 'local',
    model: config.configured ? config.model : null,
    provider: config.configured ? hostOf(config.baseUrl) : null,
  };
}
