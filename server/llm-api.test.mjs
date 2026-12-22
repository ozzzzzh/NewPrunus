import { createServer } from 'node:http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLlmApiMiddleware } from './llm-api.mjs';
import { coursePayload } from './test-fixtures.mjs';

let providerServer;
let middlewareServer;
let apiUrl = '';
let providerUrl = '';
let providerMode = 'ok';
let lastProviderRequest = null;
let providerPayload = null;
let rawProviderContent = null;

function courseOutlinePayload() {
  const full = coursePayload();
  return {
    title: full.title,
    description: full.description,
    level: full.level,
    category: full.category,
    tags: full.tags,
    modules: full.modules.map((module) => ({
      title: module.title,
      summary: module.summary,
      lessons: module.lessons.map((lesson) => ({
        title: lesson.title,
        summary: lesson.summary,
        minutes: lesson.minutes,
        keyPoints: [lesson.title, lesson.summary],
      })),
    })),
  };
}

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

function close(server) {
  return new Promise((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections?.();
  });
}

beforeAll(async () => {
  providerServer = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    lastProviderRequest = {
      url: req.url,
      headers: req.headers,
      body: raw ? JSON.parse(raw) : null,
    };

    if (providerMode === 'unauthorized') {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'invalid api key' } }));
      return;
    }
    if (providerMode === 'server_error') {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'overloaded' } }));
      return;
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        choices: [
          { message: { content: rawProviderContent ?? JSON.stringify(providerPayload) } },
        ],
      }),
    );
  });

  const providerPort = await listen(providerServer);
  providerUrl = `http://127.0.0.1:${providerPort}/v1`;

  // These tests exercise the LLM transport/normalization pipeline; auth and
  // quota behavior are covered by the account API tests.
  const middleware = createLlmApiMiddleware({ requireAuth: false });
  middlewareServer = createServer((req, res) => {
    void middleware(req, res, () => {
      res.statusCode = 404;
      res.end('fallthrough');
    });
  });
  const middlewarePort = await listen(middlewareServer);
  apiUrl = `http://127.0.0.1:${middlewarePort}`;
});

afterAll(async () => {
  await close(middlewareServer);
  await close(providerServer);
});

beforeEach(() => {
  providerMode = 'ok';
  lastProviderRequest = null;
  providerPayload = coursePayload();
  rawProviderContent = null;
  for (const [key, value] of Object.entries({
    LLM_API_KEY: 'integration-key',
    LLM_BASE_URL: providerUrl,
    LLM_MODEL: 'integration-model',
    LLM_JSON_MODE: 'on',
    LLM_TIMEOUT_MS: '5000',
    LLM_TEMPERATURE: '0.4',
    LLM_MAX_TOKENS: '4500',
    LLM_EXTRA_HEADERS: '',
    RESEARCH_ENABLED: 'off',
  })) {
    vi.stubEnv(key, value);
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
});

async function readJson(response) {
  return response.json();
}

describe('LLM API middleware', () => {
  it('exposes a secret-free status endpoint', async () => {
    const response = await fetch(`${apiUrl}/api/llm/status`);
    const body = await readJson(response);
    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      configured: true,
      engine: 'llm',
      model: 'integration-model',
    });
    expect(body.provider).toMatch(/^127\.0\.0\.1:\d+$/);
    expect(JSON.stringify(body)).not.toContain('integration-key');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('generates an item through a real HTTP round trip', async () => {
    const response = await fetch(`${apiUrl}/api/llm/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: 'Rust ownership', type: 'course' }),
    });
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(body.engine).toBe('llm');
    expect(body.model).toBe('integration-model');
    expect(body.item).toMatchObject({
      type: 'course',
      title: 'Rust Ownership, Clearly',
      packId: 'llm',
      topic: 'Rust ownership',
    });
    expect(body.item.modules).toHaveLength(2);
    expect(body.item.progress).toEqual({ completedLessonIds: [] });

    expect(lastProviderRequest.url).toBe('/v1/chat/completions');
    expect(lastProviderRequest.headers.authorization).toBe('Bearer integration-key');
    expect(lastProviderRequest.body.model).toBe('integration-model');
    expect(lastProviderRequest.body.response_format).toEqual({ type: 'json_object' });
    expect(lastProviderRequest.body.messages[0].role).toBe('system');
    expect(lastProviderRequest.body.messages[1].content).toContain('Rust ownership');
  });

  it('returns a progressive outline and then one on-demand detail chunk', async () => {
    providerPayload = courseOutlinePayload();
    const outlineResponse = await fetch(`${apiUrl}/api/llm/outline`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: 'Rust ownership', type: 'course', language: 'zh' }),
    });
    const outlineBody = await readJson(outlineResponse);

    expect(outlineResponse.status).toBe(200);
    expect(outlineBody.engine).toBe('llm');
    expect(outlineBody.item).toMatchObject({
      type: 'course',
      packId: 'llm',
      language: 'zh',
      title: 'Rust Ownership, Clearly',
    });
    expect(outlineBody.item.modules[0].lessons[0]).toMatchObject({
      title: 'Moves, copies and clones',
      paragraphs: [],
      practice: '',
      detailLoaded: false,
    });
    expect(outlineBody.item.modules.flatMap((module) => module.lessons)).toHaveLength(4);
    expect(lastProviderRequest.body.messages[1].content).toContain('outline-only');
    expect(lastProviderRequest.body.messages[0].content).toContain('Simplified Chinese');

    providerPayload = {
      paragraphs: ['所有权规则在编译期检查。', '克隆应当是有意识的选择。'],
      practice: '写三个分别转移、借用和克隆所有权的函数。',
    };
    const lesson = coursePayload().modules[0].lessons[0];
    const moduleInfo = coursePayload().modules[0];
    const detailResponse = await fetch(`${apiUrl}/api/llm/detail`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'course',
        topic: 'Rust ownership',
        itemTitle: 'Rust 所有权',
        language: 'zh',
        level: 'Intermediate',
        target: {
          kind: 'lesson',
          moduleIndex: 0,
          lessonIndex: 0,
          moduleTitle: moduleInfo.title,
          moduleSummary: moduleInfo.summary,
          lessonTitle: lesson.title,
          lessonSummary: lesson.summary,
        },
      }),
    });
    const detailBody = await readJson(detailResponse);

    expect(detailResponse.status).toBe(200);
    expect(detailBody.detail).toEqual(providerPayload);
    expect(detailBody.model).toBe('integration-model');
    expect(lastProviderRequest.body.messages[1].content).toContain('Moves, copies and clones');
    expect(lastProviderRequest.body.messages[1].content).toContain('Detail kind: lesson');
    expect(lastProviderRequest.body.max_tokens).toBeLessThanOrEqual(4500);

    const wrongTarget = await fetch(`${apiUrl}/api/llm/detail`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'course',
        topic: 'Rust ownership',
        target: { kind: 'node', nodeTitle: 'Wrong kind' },
      }),
    });
    expect(wrongTarget.status).toBe(400);
    expect((await readJson(wrongTarget)).error.code).toBe('invalid_target');
  });

  it('returns a post-lesson question set and a lesson-grounded tutor reply', async () => {
    providerPayload = {
      exercises: [
        {
          question: '经典 ESP32 上哪组 GPIO 只能输入？',
          options: ['GPIO 0–3', 'GPIO 6–11', 'GPIO 34–39', 'GPIO 25–27'],
          answerIndex: 2,
          explanation: 'GPIO 34–39 只能输入且没有内部上下拉。',
        },
        {
          question: '把 GPIO 6–11 当普通输出会影响什么？',
          options: ['外部 SPI Flash 访问', 'Wi-Fi 频段', 'ADC 参考电压', 'CPU 主频'],
          answerIndex: 0,
          explanation: 'GPIO 6–11 通常连接 SPI Flash，不能作为普通 IO 使用。',
        },
      ],
      followUpQuestions: ['GPIO 34–39 为什么没有内部上拉？', 'ESP32-S3 有哪些不同？'],
    };
    const exerciseResponse = await fetch(`${apiUrl}/api/llm/exercises`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: 'ESP32 固件开发',
        itemTitle: 'ESP32 固件开发',
        language: 'zh',
        level: 'Intermediate',
        moduleTitle: '硬件选型与开发环境',
        lessonTitle: 'ESP32 系列芯片与引脚约束',
        lessonSummary: '区分芯片资源并避开保留引脚。',
        keyPoints: ['GPIO 34–39 不能内部上拉', 'GPIO 6–11 连接 Flash'],
      }),
    });
    const exerciseBody = await readJson(exerciseResponse);
    expect(exerciseResponse.status).toBe(200);
    expect(exerciseBody.exercises).toHaveLength(2);
    expect(exerciseBody.followUpQuestions).toHaveLength(2);
    expect(exerciseBody.model).toBe('integration-model');
    expect(lastProviderRequest.body.max_tokens).toBeLessThanOrEqual(4500);
    expect(lastProviderRequest.body.messages[0].content).toContain('assessment author');
    expect(lastProviderRequest.body.messages[1].content).toContain('GPIO 34–39 不能内部上拉');

    rawProviderContent = 'GPIO 34–39 是仅输入引脚，没有内部上下拉。';
    const chatResponse = await fetch(`${apiUrl}/api/llm/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: '为什么它们不能作为输出？' }],
        context: {
          topic: 'ESP32 固件开发',
          itemTitle: 'ESP32 固件开发',
          level: 'Intermediate',
          language: 'zh',
          lessonTitle: 'ESP32 系列芯片与引脚约束',
          lessonSummary: '区分芯片资源并避开保留引脚。',
          keyPoints: ['GPIO 34–39 没有内部上下拉'],
          content: '部分 GPIO 只能输入。',
          practice: '整理引脚预算表。',
        },
      }),
    });
    const chatBody = await readJson(chatResponse);
    expect(chatResponse.status).toBe(200);
    expect(chatBody.reply).toBe('GPIO 34–39 是仅输入引脚，没有内部上下拉。');
    expect(chatBody.model).toBe('integration-model');
    expect(lastProviderRequest.body.response_format).toBeUndefined();
    expect(lastProviderRequest.body.max_tokens).toBeLessThanOrEqual(4500);
    expect(lastProviderRequest.body.messages[0].content).toContain('Lesson context');
    expect(lastProviderRequest.body.messages[1]).toEqual({
      role: 'user',
      content: '为什么它们不能作为输出？',
    });
  });

  it('grades a practice submission with structured feedback', async () => {
    rawProviderContent = JSON.stringify({
      verdict: 'correct',
      score: 88,
      feedback: 'Clear answer with the right ownership rule.',
      strengths: ['Names the single-owner rule'],
      improvements: ['Add one concrete example'],
    });
    const response = await fetch(`${apiUrl}/api/llm/practice-review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: 'Rust ownership',
        itemTitle: 'Rust Ownership',
        language: 'en',
        level: 'Beginner',
        lessonTitle: 'Ownership basics',
        lessonSummary: 'Values have one owner.',
        keyPoints: ['Every value has one owner'],
        practice: 'Explain ownership in your own words.',
        practiceTask: {
          title: 'Explain ownership',
          goal: 'Explain the single-owner rule with one example.',
          steps: ['Define ownership', 'Give a simple example'],
          successCriteria: ['Names the single-owner rule', 'Gives an example'],
        },
        answer: 'Every value has exactly one owner, and the value is dropped when the owner goes away.',
      }),
    });
    const body = await readJson(response);
    expect(response.status).toBe(200);
    expect(body.review).toMatchObject({
      verdict: 'correct',
      score: 88,
      feedback: 'Clear answer with the right ownership rule.',
    });
    expect(lastProviderRequest.body.messages[0].content).toContain('practice reviewer');
    expect(lastProviderRequest.body.messages[1].content).toContain('Every value has exactly one owner');
    expect(lastProviderRequest.body.messages[1].content).toContain('Gives an example');
  });

  it('validates request bodies and methods', async () => {
    const malformed = await fetch(`${apiUrl}/api/llm/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not json',
    });
    expect(malformed.status).toBe(400);
    expect((await readJson(malformed)).error.code).toBe('invalid_request');

    const emptyTopic = await fetch(`${apiUrl}/api/llm/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: '   ', type: 'course' }),
    });
    expect(emptyTopic.status).toBe(400);
    expect((await readJson(emptyTopic)).error.code).toBe('invalid_topic');

    const longTopic = await fetch(`${apiUrl}/api/llm/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: 'x'.repeat(141), type: 'course' }),
    });
    expect(longTopic.status).toBe(400);
    expect((await readJson(longTopic)).error.code).toBe('invalid_topic');

    const badType = await fetch(`${apiUrl}/api/llm/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: 'Rust', type: 'video' }),
    });
    expect(badType.status).toBe(400);
    expect((await readJson(badType)).error.code).toBe('invalid_type');

    const wrongMethod = await fetch(`${apiUrl}/api/llm/generate`);
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get('allow')).toBe('POST');
    expect((await readJson(wrongMethod)).error.code).toBe('method_not_allowed');

    const unknown = await fetch(`${apiUrl}/api/nope`);
    expect(unknown.status).toBe(404);
    expect((await readJson(unknown)).error.code).toBe('not_found');

    expect(lastProviderRequest).toBeNull();
  });

  it('turns provider authentication failures into a JSON API error', async () => {
    providerMode = 'unauthorized';
    const response = await fetch(`${apiUrl}/api/llm/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: 'Rust ownership', type: 'course' }),
    });
    const body = await readJson(response);
    expect(response.status).toBe(502);
    expect(body.error.code).toBe('llm_auth');
    expect(JSON.stringify(body)).not.toContain('integration-key');
  });

  it('maps provider 5xx failures to a temporary unavailability error', async () => {
    providerMode = 'server_error';
    const response = await fetch(`${apiUrl}/api/llm/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: 'Rust ownership', type: 'course' }),
    });
    const body = await readJson(response);
    expect(response.status).toBe(502);
    expect(body.error.code).toBe('llm_unavailable');
  });
});
