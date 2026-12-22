import { translate } from '../i18n';
import type {
  CourseItem,
  GuideCallout,
  GuideCode,
  GuideItem,
  LearningBrief,
  LearningItem,
  LearningType,
  LessonExercise,
  LessonFigure,
  LessonKeyTerm,
  LessonQuote,
  LessonSection,
  LessonSource,
  LessonTable,
  Level,
  MaterialAnalysis,
  MaterialExcerpt,
  OutcomeContract,
  GoalHints,
  PracticeReview,
  PracticeTask,
  QuizItem,
  Resource,
  RoadmapItem,
  UiLanguage,
} from '../types';
import { parseOutcomeContract } from '../lib/contracts';

export interface LlmStatus {
  configured: boolean;
  engine: 'llm' | 'local';
  model: string | null;
  provider: string | null;
}

export interface LlmGeneration {
  item: LearningItem;
  model: string | null;
}

export interface OutlineGenerationContext {
  contract?: OutcomeContract;
  goalHints?: GoalHints;
  materials?: MaterialExcerpt[];
}

export interface LessonGenerationContext {
  contract?: OutcomeContract;
  materials?: MaterialExcerpt[];
}

export class LlmClientError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = 'llm_error', status = 0) {
    super(message);
    this.name = 'LlmClientError';
    this.code = code;
    this.status = status;
  }
}

const LLM_ERROR_MESSAGE_KEYS: Record<string, string> = {
  llm_auth: 'The LLM provider rejected the API key.',
  llm_rate_limited: 'The LLM provider rate-limited the request.',
  llm_timeout: 'The LLM request timed out.',
  client_timeout: 'The LLM request timed out.',
  network_error: 'Could not reach the LLM service.',
  llm_unreachable: 'Could not reach the LLM provider.',
  llm_unavailable: 'The LLM provider is temporarily unavailable.',
  llm_invalid_output:
    'The model returned content in an unexpected format after retrying. Please try again, or switch to a different model.',
  invalid_response: 'The LLM returned an unusable response.',
  llm_truncated: 'The LLM response was cut off before it finished.',
  llm_not_configured: 'External LLM is not configured.',
  llm_rejected: 'The LLM provider rejected the request.',
  llm_empty: 'The LLM returned an unusable response.',
  llm_bad_response: 'The LLM returned an unusable response.',
  auth_required: 'Sign in to use AI generation.',
  quota_exceeded:
    'Your monthly AI quota is used up. Upgrade your plan or wait for the next period.',
  course_limit_reached:
    'You have used all courses in this month’s plan. Upgrade to keep generating.',
  plan_upgrade_required:
    'This feature is not included in your current plan. Upgrade to use it.',
  concurrency_limited:
    'A previous AI request is still running. Wait for it to finish and try again.',
  rate_limited: 'Too many requests. Try again in a moment.',
};

export function isAccountGateLlmError(error: unknown): boolean {
  return (
    error instanceof LlmClientError &&
    ['auth_required', 'quota_exceeded', 'course_limit_reached', 'plan_upgrade_required', 'concurrency_limited'].includes(
      error.code,
    )
  );
}

/** Human-friendly reason for a failed LLM call, localized for toasts and inline errors. */
export function describeLlmError(error: unknown, language: UiLanguage): string {
  if (error instanceof LlmClientError) {
    const key = LLM_ERROR_MESSAGE_KEYS[error.code];
    if (key) return translate(language, key);
  }
  return translate(language, 'The LLM request failed.');
}

const STATUS_TIMEOUT_MS = 4000;
// Longer than the server's maximum upstream timeout (180s), which stays in control.
const GENERATE_TIMEOUT_MS = 190_000;
const CHAT_TIMEOUT_MS = 60_000;
const PRACTICE_REVIEW_TIMEOUT_MS = 70_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

function hasStrings(record: Record<string, unknown>, keys: string[]): boolean {
  return keys.every((key) => typeof record[key] === 'string' && (record[key] as string).length > 0);
}

/**
 * Lightweight structural guard for server-generated items. The server performs
 * full normalization; this protects the UI from a truncated or unexpected body.
 */
function isLearningItem(value: unknown, expectedType: LearningType): value is LearningItem {
  if (!isRecord(value)) return false;
  if (typeof value.id !== 'string' || !value.id) return false;
  if (value.type !== expectedType) return false;
  if (!['course', 'roadmap', 'guide', 'quiz'].includes(String(value.type))) return false;
  if (!hasStrings(value, ['title', 'description', 'createdAt', 'updatedAt', 'lastAccessedAt'])) return false;
  if (typeof value.estimatedMinutes !== 'number' || !Number.isFinite(value.estimatedMinutes)) return false;
  if (!Array.isArray(value.tags)) return false;
  if (!isRecord(value.progress)) return false;

  switch (expectedType) {
    case 'course': {
      if (!Array.isArray(value.modules) || value.modules.length === 0) return false;
      if (!isStringArray(value.progress.completedLessonIds)) return false;
      return value.modules.every((module) => {
        if (!isRecord(module) || !hasStrings(module, ['id', 'title', 'summary'])) return false;
        if (!Array.isArray(module.lessons) || module.lessons.length === 0) return false;
        return module.lessons.every((lesson) => {
          if (!isRecord(lesson) || !hasStrings(lesson, ['id', 'title', 'summary'])) return false;
          if (typeof lesson.minutes !== 'number' || !isStringArray(lesson.paragraphs)) return false;
          if (typeof lesson.practice !== 'string') return false;
          // A progressive outline may omit the lesson body until it is opened.
          if (lesson.detailLoaded === false) return true;
          return lesson.practice.length > 0 && lesson.paragraphs.length > 0;
        });
      });
    }
    case 'roadmap': {
      if (!Array.isArray(value.stages) || value.stages.length === 0) return false;
      if (!Array.isArray(value.nodes) || value.nodes.length === 0) return false;
      if (!isStringArray(value.progress.completedNodeIds)) return false;
      const stagesOk = value.stages.every(
        (stage) => isRecord(stage) && hasStrings(stage, ['id', 'title', 'summary']),
      );
      const nodesOk = value.nodes.every((node) => {
        if (!isRecord(node) || !hasStrings(node, ['id', 'stageId', 'title', 'summary'])) {
          return false;
        }
        if (
          typeof node.minutes !== 'number' ||
          typeof node.practice !== 'string' ||
          typeof node.why !== 'string' ||
          !Array.isArray(node.resources)
        ) {
          return false;
        }
        if (node.detailLoaded === false) return true;
        return node.practice.length > 0 && node.why.length > 0;
      });
      return stagesOk && nodesOk;
    }
    case 'guide': {
      if (!Array.isArray(value.outcomes)) return false;
      if (!Array.isArray(value.sections) || value.sections.length === 0) return false;
      if (!isStringArray(value.progress.readSectionIds)) return false;
      return value.sections.every((section) => {
        if (!isRecord(section) || !hasStrings(section, ['id', 'title'])) return false;
        if (typeof section.minutes !== 'number') return false;
        if (!isStringArray(section.paragraphs) || !isStringArray(section.bullets)) return false;
        // A progressive outline has a short summary instead of a section body.
        if (section.detailLoaded === false) return true;
        if (section.paragraphs.length === 0) return false;
        if (!isRecord(section.callout)) return false;
        const callout = section.callout;
        if (!hasStrings(callout, ['title', 'body'])) return false;
        return typeof callout.tone === 'string';
      });
    }
    case 'quiz': {
      if (!Array.isArray(value.questions)) return false;
      if (typeof value.passScore !== 'number') return false;
      if (typeof value.progress.attempts !== 'number') return false;
      // Progressive quizzes carry only the planned question count at outline time.
      if (value.questions.length === 0) {
        return typeof value.questionCount === 'number' && value.questionCount > 0;
      }
      return value.questions.every((question) => {
        if (!isRecord(question) || !hasStrings(question, ['id', 'question', 'explanation'])) return false;
        if (!isStringArray(question.options) || question.options.length === 0) return false;
        if (typeof question.answerIndex !== 'number') return false;
        return question.answerIndex >= 0 && question.answerIndex < question.options.length;
      });
    }
    default:
      return false;
  }
}

function errorFromPayload(data: unknown, status: number): LlmClientError {
  if (isRecord(data) && isRecord(data.error)) {
    const error = data.error;
    const message =
      typeof error.message === 'string' && error.message.trim()
        ? error.message.trim()
        : `LLM service error (HTTP ${status}).`;
    const code = typeof error.code === 'string' ? error.code : 'llm_error';
    return new LlmClientError(message.slice(0, 240), code, status);
  }
  return new LlmClientError(`LLM service error (HTTP ${status}).`, 'llm_error', status);
}

interface JsonResponse {
  ok: boolean;
  status: number;
  data: unknown;
}

async function requestJson(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<JsonResponse> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const abortFromExternal = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', abortFromExternal, { once: true });
  }

  let response: Response;
  let text: string;
  try {
    response = await fetch(url, { ...init, signal: controller.signal });
    text = await response.text();
  } catch {
    if (externalSignal?.aborted) {
      throw new LlmClientError('Request cancelled.', 'cancelled', 0);
    }
    if (timedOut) {
      throw new LlmClientError('The LLM request timed out.', 'client_timeout', 0);
    }
    throw new LlmClientError('Could not reach the LLM service.', 'network_error', 0);
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', abortFromExternal);
  }

  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  return { ok: response.ok, status: response.status, data };
}

/** Ask the app server whether an external LLM is configured. */
export async function fetchLlmStatus(signal?: AbortSignal): Promise<LlmStatus> {
  const response = await requestJson(
    '/api/llm/status',
    { method: 'GET', headers: { Accept: 'application/json' } },
    STATUS_TIMEOUT_MS,
    signal,
  );

  if (!response.ok || !isRecord(response.data) || typeof response.data.configured !== 'boolean') {
    throw errorFromPayload(response.data, response.status);
  }

  const data = response.data;
  const configured = Boolean(data.configured);
  return {
    configured,
    engine: configured ? 'llm' : 'local',
    model: configured && typeof data.model === 'string' ? data.model : null,
    provider: configured && typeof data.provider === 'string' ? data.provider : null,
  };
}

/* ------------------------------ Shared status ------------------------------ */

let cachedLlmStatus: LlmStatus | null = null;
let pendingLlmStatus: Promise<LlmStatus> | null = null;

/**
 * Every component that needs the engine pill shares one request instead of
 * each mounting its own status probe. Pass force=true when the answer must be
 * fresh (e.g. right before generating).
 */
export function getCachedLlmStatus(): LlmStatus | null {
  return cachedLlmStatus;
}

export function refreshLlmStatus(force = false): Promise<LlmStatus> {
  if (!force) {
    if (cachedLlmStatus) return Promise.resolve(cachedLlmStatus);
    if (pendingLlmStatus) return pendingLlmStatus;
  }
  const request = fetchLlmStatus()
    .then((status) => {
      cachedLlmStatus = status;
      return status;
    })
    .finally(() => {
      if (pendingLlmStatus === request) pendingLlmStatus = null;
    });
  if (!force) pendingLlmStatus = request;
  return request;
}

/** Ask the app server to generate one LearningItem with the external LLM. */
export async function generateWithLlm(
  topic: string,
  type: LearningType,
  signal?: AbortSignal,
): Promise<LlmGeneration> {
  const response = await requestJson(
    '/api/llm/generate',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ topic, type }),
    },
    GENERATE_TIMEOUT_MS,
    signal,
  );

  if (!response.ok) {
    throw errorFromPayload(response.data, response.status);
  }

  if (
    !isRecord(response.data) ||
    !isLearningItem(response.data.item, type)
  ) {
    throw new LlmClientError(
      'The LLM service returned an unexpected outline.',
      'invalid_response',
      response.status,
    );
  }

  return {
    item: response.data.item,
    model: typeof response.data.model === 'string' ? response.data.model : null,
  };
}

/* -------------------------- Progressive generation ------------------------- */

export type GuideSectionRole = 'overview' | 'stage' | 'plan';

export interface LessonDetail {
  paragraphs: string[];
  practice: string;
  practiceTask?: PracticeTask;
  sections?: LessonSection[];
  sources?: LessonSource[];
}

export interface NodeDetail {
  why: string;
  practice: string;
  resources: Resource[];
}

export interface GuideSectionDetail {
  paragraphs: string[];
  bullets: string[];
  callout: GuideCallout;
  code?: GuideCode;
}

export interface QuizQuestionDetail {
  id: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface LessonExerciseSet {
  exercises: LessonExercise[];
  followUpQuestions: string[];
}

export interface TutorMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface TutorContext {
  type: 'course';
  topic: string;
  itemTitle: string;
  level: Level;
  language: UiLanguage;
  moduleTitle?: string;
  moduleSummary?: string;
  lessonTitle: string;
  lessonSummary?: string;
  keyPoints?: string[];
  content?: string;
  practice?: string;
}

/** Generate only the outline of a learning path; details load on demand. */
export async function generateContractsWithLlm(
  topic: string,
  language: UiLanguage,
  hints: GoalHints,
  signal?: AbortSignal,
): Promise<{ contracts: OutcomeContract[]; model: string | null }> {
  const response = await requestJson(
    '/api/llm/contract',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ topic, language, hints, type: 'course' }),
    },
    GENERATE_TIMEOUT_MS,
    signal,
  );
  if (!response.ok) throw errorFromPayload(response.data, response.status);
  if (!isRecord(response.data) || !Array.isArray(response.data.contracts)) {
    throw new LlmClientError('The LLM service returned an unexpected contract.', 'invalid_response', response.status);
  }
  const contracts = response.data.contracts
    .map((entry) => parseOutcomeContract(entry))
    .filter((entry): entry is OutcomeContract => Boolean(entry));
  if (contracts.length === 0) {
    throw new LlmClientError('The LLM service returned an unexpected contract.', 'invalid_response', response.status);
  }
  return {
    contracts,
    model: typeof response.data.model === 'string' ? response.data.model : null,
  };
}

const EMPTY_ANALYSIS: MaterialAnalysis = {
  objectives: [],
  scope: [],
  keyTerms: [],
  assessmentPoints: [],
  coverage: [],
  gaps: [],
  conflicts: [],
};

export async function analyzeMaterialsWithLlm(input: {
  topic: string;
  language: UiLanguage;
  contract?: OutcomeContract;
  materials: MaterialExcerpt[];
}): Promise<MaterialAnalysis> {
  const response = await requestJson(
    '/api/llm/material-analysis',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(input),
    },
    GENERATE_TIMEOUT_MS,
  );
  if (!response.ok) throw errorFromPayload(response.data, response.status);
  const raw = isRecord(response.data) && isRecord(response.data.analysis) ? response.data.analysis : null;
  if (!raw) return EMPTY_ANALYSIS;
  const list = (value: unknown) =>
    Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
  const coverage = Array.isArray(raw.coverage)
    ? raw.coverage
        .filter(isRecord)
        .map((entry) => {
          const covered: 'yes' | 'partial' | 'no' =
            entry.covered === 'yes' || entry.covered === 'partial' || entry.covered === 'no'
              ? entry.covered
              : 'no';
          return {
            criterionId: typeof entry.criterionId === 'string' ? entry.criterionId : '',
            criterion: typeof entry.criterion === 'string' ? entry.criterion : '',
            covered,
            ...(typeof entry.evidence === 'string' && entry.evidence ? { evidence: entry.evidence } : {}),
          };
        })
        .filter((entry) => entry.criterionId)
    : [];
  return {
    objectives: list(raw.objectives),
    scope: list(raw.scope),
    keyTerms: list(raw.keyTerms),
    assessmentPoints: list(raw.assessmentPoints),
    coverage,
    gaps: list(raw.gaps),
    conflicts: list(raw.conflicts),
  };
}

export async function extractUrlMaterial(
  url: string,
): Promise<{ title: string; url: string; text: string }> {
  const response = await requestJson(
    '/api/materials/url',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ url }),
    },
    30_000,
  );
  if (!response.ok) throw errorFromPayload(response.data, response.status);
  if (
    !isRecord(response.data) ||
    typeof response.data.text !== 'string' ||
    !response.data.text.trim()
  ) {
    throw new LlmClientError('Could not read that web page.', 'invalid_materials', response.status);
  }
  return {
    title: typeof response.data.title === 'string' && response.data.title.trim()
      ? response.data.title.trim().slice(0, 200)
      : new URL(url).hostname,
    url: typeof response.data.url === 'string' ? response.data.url : url,
    text: response.data.text,
  };
}

export async function generateOutlineWithLlm(
  topic: string,
  type: LearningType,
  language: UiLanguage,
  signal?: AbortSignal,
  brief?: LearningBrief,
  context?: OutlineGenerationContext,
): Promise<LlmGeneration> {
  const response = await requestJson(
    '/api/llm/outline',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        topic,
        type,
        language,
        ...(brief ? { brief } : {}),
        ...(context?.contract ? { contract: context.contract } : {}),
        ...(context?.goalHints && Object.keys(context.goalHints).length > 0
          ? { goalHints: context.goalHints }
          : {}),
        ...(context?.materials?.length ? { materials: context.materials } : {}),
      }),
    },
    GENERATE_TIMEOUT_MS,
    signal,
  );

  if (!response.ok) throw errorFromPayload(response.data, response.status);
  if (!isRecord(response.data) || !isLearningItem(response.data.item, type)) {
    throw new LlmClientError(
      'The LLM service returned an unexpected outline.',
      'invalid_response',
      response.status,
    );
  }

  return {
    item: response.data.item,
    model: typeof response.data.model === 'string' ? response.data.model : null,
  };
}

async function postDetail(
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await requestJson(
    '/api/llm/detail',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    },
    GENERATE_TIMEOUT_MS,
    signal,
  );
  if (!response.ok) throw errorFromPayload(response.data, response.status);
  if (!isRecord(response.data) || !('detail' in response.data)) {
    throw new LlmClientError(
      'The LLM service returned an unexpected detail.',
      'invalid_response',
      response.status,
    );
  }
  return response.data.detail;
}

function invalidDetail(): LlmClientError {
  return new LlmClientError(
    'The LLM service returned an unexpected detail.',
    'invalid_response',
    200,
  );
}

function parseLessonSection(value: unknown): LessonSection {
  if (
    !isRecord(value) ||
    typeof value.heading !== 'string' ||
    !value.heading ||
    !isStringArray(value.paragraphs) ||
    value.paragraphs.length === 0
  ) {
    throw invalidDetail();
  }
  const section: LessonSection = {
    heading: value.heading,
    paragraphs: value.paragraphs,
  };
  if (isStringArray(value.bullets) && value.bullets.length > 0) {
    section.bullets = value.bullets;
  }
  if (isStringArray(value.steps) && value.steps.length > 0) {
    section.steps = value.steps;
  }
  if (Array.isArray(value.keyTerms)) {
    const keyTerms: LessonKeyTerm[] = value.keyTerms
      .filter(
        (entry): entry is { term: string; definition: string } =>
          isRecord(entry) &&
          typeof entry.term === 'string' &&
          Boolean(entry.term) &&
          typeof entry.definition === 'string' &&
          Boolean(entry.definition),
      )
      .map((entry) => ({ term: entry.term, definition: entry.definition }));
    if (keyTerms.length > 0) section.keyTerms = keyTerms;
  }
  if (
    isRecord(value.callout) &&
    typeof value.callout.title === 'string' &&
    typeof value.callout.body === 'string' &&
    value.callout.title &&
    value.callout.body &&
    ['tip', 'insight', 'warning'].includes(String(value.callout.tone))
  ) {
    section.callout = {
      tone: value.callout.tone as GuideCallout['tone'],
      title: value.callout.title,
      body: value.callout.body,
    };
  }
  if (
    isRecord(value.table) &&
    isStringArray(value.table.columns) &&
    value.table.columns.length >= 2 &&
    Array.isArray(value.table.rows)
  ) {
    const columns = value.table.columns.slice(0, 6);
    const rows = value.table.rows
      .slice(0, 10)
      .filter(Array.isArray)
      .map((row) => columns.map((_, index) => (typeof row[index] === 'string' ? row[index] : '')))
      .filter((row) => row.some(Boolean));
    if (rows.length > 0) {
      const table: LessonTable = { columns, rows };
      if (typeof value.table.caption === 'string' && value.table.caption) {
        table.caption = value.table.caption;
      }
      section.table = table;
    }
  }
  if (isRecord(value.quote) && typeof value.quote.text === 'string' && value.quote.text) {
    const quote: LessonQuote = { text: value.quote.text };
    if (typeof value.quote.source === 'string' && value.quote.source) {
      quote.source = value.quote.source;
    }
    section.quote = quote;
  }
  if (
    isRecord(value.figure) &&
    typeof value.figure.url === 'string' &&
    /^https?:\/\//i.test(value.figure.url) &&
    typeof value.figure.alt === 'string' &&
    value.figure.alt
  ) {
    const figure: LessonFigure = { url: value.figure.url, alt: value.figure.alt };
    if (typeof value.figure.caption === 'string' && value.figure.caption) {
      figure.caption = value.figure.caption;
    }
    section.figure = figure;
  }
  if (isRecord(value.code) && typeof value.code.code === 'string' && value.code.code) {
    section.code = {
      language: typeof value.code.language === 'string' ? value.code.language : 'text',
      label: typeof value.code.label === 'string' ? value.code.label : 'Example',
      code: value.code.code,
    };
  }
  return section;
}

function parsePracticeTask(value: unknown): PracticeTask | undefined {
  if (!isRecord(value)) return undefined;
  const title = typeof value.title === 'string' ? value.title.trim() : '';
  const goal = typeof value.goal === 'string' ? value.goal.trim() : '';
  const steps = isStringArray(value.steps)
    ? value.steps.map((step) => step.trim()).filter(Boolean)
    : [];
  if (!goal || steps.length === 0) return undefined;
  const example = typeof value.example === 'string' && value.example.trim() ? value.example : undefined;
  const successCriteria = isStringArray(value.successCriteria)
    ? value.successCriteria.map((entry) => entry.trim()).filter(Boolean)
    : [];
  return {
    title: title || goal.slice(0, 80),
    goal,
    steps,
    ...(example ? { example } : {}),
    ...(successCriteria.length > 0 ? { successCriteria } : {}),
  };
}

export function parseLessonDetail(value: unknown): LessonDetail {
  if (!isRecord(value) || typeof value.practice !== 'string' || !value.practice) {
    throw invalidDetail();
  }
  const practiceTask = parsePracticeTask(value.practiceTask);
  let sections: LessonSection[] | undefined;
  if (Array.isArray(value.sections)) {
    if (value.sections.length === 0) throw invalidDetail();
    sections = value.sections.map(parseLessonSection);
  }
  const paragraphs =
    isStringArray(value.paragraphs) && value.paragraphs.length > 0
      ? value.paragraphs
      : sections?.flatMap((section) => section.paragraphs) ?? [];
  if (paragraphs.length === 0) throw invalidDetail();
  const sources: LessonSource[] = [];
  if (Array.isArray(value.sources)) {
    for (const entry of value.sources) {
      if (!isRecord(entry)) continue;
      const title = typeof entry.title === 'string' ? entry.title.trim() : '';
      let url: string | undefined;
      if (typeof entry.url === 'string' && entry.url.trim()) {
        try {
          const parsed = new URL(entry.url);
          if (parsed.protocol === 'http:' || parsed.protocol === 'https:') url = entry.url;
        } catch {
          url = undefined;
        }
      }
      const kind =
        entry.kind === 'material' || entry.kind === 'public' || entry.kind === 'ai'
          ? entry.kind
          : undefined;
      if (!title && !url) continue;
      sources.push({
        title: title || url || 'Source',
        ...(url ? { url } : {}),
        ...(typeof entry.locator === 'string' && entry.locator ? { locator: entry.locator } : {}),
        ...(typeof entry.quote === 'string' && entry.quote ? { quote: entry.quote } : {}),
        ...(kind ? { kind } : {}),
        ...(typeof entry.description === 'string' && entry.description
          ? { description: entry.description }
          : {}),
      });
    }
  }
  return {
    paragraphs,
    practice: value.practice,
    ...(practiceTask ? { practiceTask } : {}),
    ...(sections ? { sections } : {}),
    ...(sources.length > 0 ? { sources } : {}),
  };
}

export function parseNodeDetail(value: unknown): NodeDetail {
  if (
    !isRecord(value) ||
    typeof value.why !== 'string' ||
    !value.why ||
    typeof value.practice !== 'string' ||
    !value.practice ||
    !Array.isArray(value.resources)
  ) {
    throw invalidDetail();
  }
  const resources: Resource[] = value.resources.filter(
    (entry): entry is Resource =>
      isRecord(entry) && typeof entry.label === 'string' && typeof entry.url === 'string',
  );
  return { why: value.why, practice: value.practice, resources };
}

function parseGuideSectionDetail(value: unknown): GuideSectionDetail {
  if (
    !isRecord(value) ||
    !isStringArray(value.paragraphs) ||
    value.paragraphs.length === 0 ||
    !isStringArray(value.bullets) ||
    !isRecord(value.callout) ||
    typeof value.callout.title !== 'string' ||
    typeof value.callout.body !== 'string' ||
    !['tip', 'insight', 'warning'].includes(String(value.callout.tone))
  ) {
    throw invalidDetail();
  }

  const detail: GuideSectionDetail = {
    paragraphs: value.paragraphs,
    bullets: value.bullets,
    callout: {
      tone: value.callout.tone as GuideCallout['tone'],
      title: value.callout.title,
      body: value.callout.body,
    },
  };
  if (isRecord(value.code) && typeof value.code.code === 'string' && value.code.code) {
    detail.code = {
      language: typeof value.code.language === 'string' ? value.code.language : 'text',
      label: typeof value.code.label === 'string' ? value.code.label : 'Example',
      code: value.code.code,
    };
  }
  return detail;
}

function parseQuestionDetail(value: unknown): Omit<QuizQuestionDetail, 'id'> {
  if (
    !isRecord(value) ||
    typeof value.question !== 'string' ||
    !value.question ||
    typeof value.explanation !== 'string' ||
    !isStringArray(value.options) ||
    value.options.length !== 4 ||
    new Set(value.options.map((option) => option.toLowerCase())).size !== 4 ||
    typeof value.answerIndex !== 'number' ||
    !Number.isInteger(value.answerIndex) ||
    value.answerIndex < 0 ||
    value.answerIndex >= 4
  ) {
    throw invalidDetail();
  }
  return {
    question: value.question,
    options: value.options,
    answerIndex: value.answerIndex,
    explanation: value.explanation,
  };
}

export function parseExerciseSet(value: unknown): LessonExerciseSet {
  if (!isRecord(value) || !Array.isArray(value.exercises) || value.exercises.length === 0) {
    throw invalidDetail();
  }
  return {
    exercises: value.exercises.slice(0, 5).map((entry) => parseQuestionDetail(entry)),
    followUpQuestions: isStringArray(value.followUpQuestions)
      ? value.followUpQuestions.slice(0, 4)
      : [],
  };
}

export async function generateLessonDetail(
  item: CourseItem,
  moduleIndex: number,
  lessonIndex: number,
  language: UiLanguage,
  signal?: AbortSignal,
  context?: LessonGenerationContext,
): Promise<LessonDetail> {
  const module = item.modules[moduleIndex];
  const lesson = module?.lessons[lessonIndex];
  if (!module || !lesson) {
    throw new LlmClientError('That lesson could not be found.', 'invalid_request', 0);
  }
  const detail = await postDetail(
    {
      type: 'course',
      topic: item.topic,
      itemTitle: item.title,
      language,
      level: item.level,
      ...(item.brief ? { brief: item.brief } : {}),
      ...(context?.contract ?? item.outcomeContract
        ? { contract: context?.contract ?? item.outcomeContract }
        : {}),
      ...(context?.materials?.length ? { materials: context.materials } : {}),
      target: {
        kind: 'lesson',
        moduleIndex,
        lessonIndex,
        moduleTitle: module.title,
        moduleSummary: module.summary,
        lessonTitle: lesson.title,
        lessonSummary: lesson.summary,
        keyPoints: lesson.keyPoints ?? [],
      },
    },
    signal,
  );
  return parseLessonDetail(detail);
}

export async function generateNodeDetail(
  item: RoadmapItem,
  nodeId: string,
  language: UiLanguage,
  signal?: AbortSignal,
): Promise<NodeDetail> {
  const node = item.nodes.find((entry) => entry.id === nodeId);
  if (!node) throw new LlmClientError('That milestone could not be found.', 'invalid_request', 0);
  const stageIndex = item.stages.findIndex((stage) => stage.id === node.stageId);
  const stage = item.stages[stageIndex];
  const nodeIndex = item.nodes
    .filter((entry) => entry.stageId === node.stageId)
    .findIndex((entry) => entry.id === node.id);
  if (!stage || nodeIndex < 0) {
    throw new LlmClientError('That milestone could not be found.', 'invalid_request', 0);
  }
  const detail = await postDetail(
    {
      type: 'roadmap',
      topic: item.topic,
      itemTitle: item.title,
      language,
      level: item.level,
      ...(item.brief ? { brief: item.brief } : {}),
      target: {
        kind: 'node',
        stageIndex: Math.max(0, stageIndex),
        nodeIndex,
        stageTitle: stage.title,
        stageSummary: stage.summary,
        nodeTitle: node.title,
        nodeSummary: node.summary,
        keyPoints: node.keyPoints ?? [],
      },
    },
    signal,
  );
  return parseNodeDetail(detail);
}

export async function generateGuideSectionDetail(
  item: GuideItem,
  sectionId: string,
  language: UiLanguage,
  signal?: AbortSignal,
): Promise<GuideSectionDetail> {
  const sectionIndex = item.sections.findIndex((section) => section.id === sectionId);
  const section = item.sections[sectionIndex];
  if (!section) throw new LlmClientError('That section could not be found.', 'invalid_request', 0);
  const role: GuideSectionRole =
    sectionIndex === 0 ? 'overview' : sectionIndex === item.sections.length - 1 ? 'plan' : 'stage';
  const detail = await postDetail(
    {
      type: 'guide',
      topic: item.topic,
      itemTitle: item.title,
      language,
      level: item.level,
      ...(item.brief ? { brief: item.brief } : {}),
      target: {
        kind: 'guide-section',
        sectionIndex,
        sectionCount: item.sections.length,
        role,
        sectionTitle: section.title,
        sectionSummary: section.summary ?? '',
        keyPoints: section.keyPoints ?? [],
      },
    },
    signal,
  );
  return parseGuideSectionDetail(detail);
}

export async function generateQuizQuestionDetail(
  item: QuizItem,
  questionIndex: number,
  language: UiLanguage,
  signal?: AbortSignal,
): Promise<QuizQuestionDetail> {
  const questionCount = Math.max(item.questionCount ?? 0, item.questions.length) || 5;
  const previousQuestions = item.questions
    .slice(0, questionIndex)
    .map((question) => question?.question)
    .filter((question): question is string => Boolean(question));
  const detail = await postDetail(
    {
      type: 'quiz',
      topic: item.topic,
      itemTitle: item.title,
      language,
      level: item.level,
      ...(item.brief ? { brief: item.brief } : {}),
      target: {
        kind: 'quiz-question',
        questionIndex,
        questionCount,
        previousQuestions,
      },
    },
    signal,
  );
  return {
    id: `${item.id}-q${questionIndex}`,
    ...parseQuestionDetail(detail),
  };
}

/** Generate the post-lesson question set from the lesson outline. */
export async function generateLessonExercises(
  item: CourseItem,
  moduleIndex: number,
  lessonIndex: number,
  language: UiLanguage,
  signal?: AbortSignal,
  options?: { count?: number; previousQuestions?: string[] },
): Promise<LessonExerciseSet> {
  const module = item.modules[moduleIndex];
  const lesson = module?.lessons[lessonIndex];
  if (!module || !lesson) {
    throw new LlmClientError('That lesson could not be found.', 'invalid_request', 0);
  }
  const response = await requestJson(
    '/api/llm/exercises',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        type: 'course',
        topic: item.topic,
        itemTitle: item.title,
        language,
        level: item.level,
        ...(item.brief ? { brief: item.brief } : {}),
        moduleTitle: module.title,
        moduleSummary: module.summary,
        lessonTitle: lesson.title,
        lessonSummary: lesson.summary,
        keyPoints: lesson.keyPoints ?? [],
        count: options?.count ?? 3,
        previousQuestions: options?.previousQuestions ?? [],
      }),
    },
    GENERATE_TIMEOUT_MS,
    signal,
  );
  if (!response.ok) throw errorFromPayload(response.data, response.status);
  if (!isRecord(response.data) || !Array.isArray(response.data.exercises)) {
    throw new LlmClientError(
      'The LLM service returned an unexpected question set.',
      'invalid_response',
      response.status,
    );
  }
  return parseExerciseSet(response.data);
}

export interface PracticeReviewInput {
  topic: string;
  itemTitle: string;
  language: UiLanguage;
  level?: string;
  lessonTitle: string;
  lessonSummary?: string;
  keyPoints?: string[];
  practice: string;
  practiceTask?: PracticeTask;
  answer: string;
}

/** Ask the AI to grade a learner's practice submission against the task. */
export async function reviewPracticeWithLlm(
  input: PracticeReviewInput,
  signal?: AbortSignal,
): Promise<{ review: PracticeReview; model: string | null }> {
  const response = await requestJson(
    '/api/llm/practice-review',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(input),
    },
    PRACTICE_REVIEW_TIMEOUT_MS,
    signal,
  );
  if (!response.ok) throw errorFromPayload(response.data, response.status);
  if (!isRecord(response.data) || !isRecord(response.data.review)) {
    throw new LlmClientError(
      'The LLM service returned unexpected practice feedback.',
      'invalid_response',
      response.status,
    );
  }
  const raw = response.data.review;
  const verdict =
    raw.verdict === 'correct' || raw.verdict === 'partial' || raw.verdict === 'incorrect'
      ? raw.verdict
      : 'partial';
  const scoreRaw = Number(raw.score);
  const score = Number.isFinite(scoreRaw)
    ? Math.min(100, Math.max(0, Math.round(scoreRaw)))
    : verdict === 'correct'
      ? 85
      : verdict === 'partial'
        ? 60
        : 30;
  const feedback = typeof raw.feedback === 'string' ? raw.feedback.trim() : '';
  if (!feedback) {
    throw new LlmClientError(
      'The LLM service returned empty practice feedback.',
      'invalid_response',
      response.status,
    );
  }
  const strengths = isStringArray(raw.strengths) ? raw.strengths.filter(Boolean).slice(0, 4) : [];
  const improvements = isStringArray(raw.improvements) ? raw.improvements.filter(Boolean).slice(0, 4) : [];
  return {
    review: {
      verdict,
      score,
      feedback,
      ...(strengths.length > 0 ? { strengths } : {}),
      ...(improvements.length > 0 ? { improvements } : {}),
    },
    model: typeof response.data.model === 'string' ? response.data.model : null,
  };
}

/** Ask the AI tutor a follow-up question about the current lesson. */
export async function askLlmTutor(
  messages: TutorMessage[],
  context: TutorContext,
  signal?: AbortSignal,
): Promise<{ reply: string; model: string | null }> {
  const response = await requestJson(
    '/api/llm/chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ messages, context }),
    },
    CHAT_TIMEOUT_MS,
    signal,
  );
  if (!response.ok) throw errorFromPayload(response.data, response.status);
  if (!isRecord(response.data) || typeof response.data.reply !== 'string' || !response.data.reply) {
    throw new LlmClientError(
      'The LLM service returned an unexpected reply.',
      'invalid_response',
      response.status,
    );
  }
  return {
    reply: response.data.reply,
    model: typeof response.data.model === 'string' ? response.data.model : null,
  };
}
