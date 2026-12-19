import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LlmOutputError,
  LlmServiceError,
  buildChatMessages,
  buildDetailMessages,
  buildExerciseMessages,
  buildMessages,
  buildOutlineMessages,
  extractJsonObject,
  generateChatReply,
  generateDetailWithLlm,
  generateExercisesWithLlm,
  generateOutlineWithLlm,
  generateWithLlm,
  getLlmConfig,
  getLlmStatus,
  normalizeDetailChunk,
  normalizeExerciseSet,
  normalizeLlmItem,
  normalizeOutlineItem,
  validateChatRequest,
  validateDetailRequest,
  validateExerciseRequest,
} from './llm.mjs';
import { coursePayload, guidePayload, quizPayload, roadmapPayload } from './test-fixtures.mjs';
import { classifyLearningScope } from './research.mjs';

const BASE_ENV = {
  LLM_API_KEY: 'test-key',
  LLM_BASE_URL: 'https://mock.local/v1',
  LLM_MODEL: 'mock-model',
  LLM_JSON_MODE: 'on',
  LLM_TIMEOUT_MS: '5000',
  LLM_TEMPERATURE: '0.4',
  LLM_MAX_TOKENS: '4500',
  LLM_EXTRA_HEADERS: '',
  RESEARCH_ENABLED: 'off',
};

function stubEnv(overrides = {}) {
  for (const [key, value] of Object.entries({ ...BASE_ENV, ...overrides })) {
    vi.stubEnv(key, value);
  }
}

function chatResponse(content, status = 200) {
  const payload =
    status === 200
      ? { choices: [{ message: { content } }] }
      : { error: { message: 'provider error' } };
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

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

function roadmapOutlinePayload() {
  const full = roadmapPayload();
  return {
    title: full.title,
    description: full.description,
    level: full.level,
    category: full.category,
    tags: full.tags,
    stages: full.stages.map((stage) => ({
      title: stage.title,
      summary: stage.summary,
      nodes: stage.nodes.map((node) => ({
        title: node.title,
        summary: node.summary,
        minutes: node.minutes,
        keyPoints: [node.title, node.summary],
      })),
    })),
  };
}

function guideOutlinePayload() {
  const full = guidePayload();
  return {
    title: full.title,
    description: full.description,
    level: full.level,
    category: full.category,
    tags: full.tags,
    outcomes: full.outcomes,
    sections: full.sections.map((section) => ({
      title: section.title,
      summary: section.paragraphs[0],
      minutes: section.minutes,
      keyPoints: [section.title, section.paragraphs[0]],
    })),
  };
}

function lessonDetailRequest(overrides = {}) {
  return {
    type: 'course',
    topic: 'Rust ownership',
    itemTitle: 'Rust Ownership, Clearly',
    language: 'en',
    level: 'Intermediate',
    target: {
      kind: 'lesson',
      moduleIndex: 0,
      lessonIndex: 0,
      moduleTitle: 'Ownership basics',
      moduleSummary: 'Build a working mental model of who owns a value.',
      lessonTitle: 'Moves, copies and clones',
      lessonSummary: 'See why assignment sometimes moves a value.',
      keyPoints: ['Assignment moves non-Copy values', 'Clone is an explicit deep copy'],
    },
    ...overrides,
  };
}

beforeEach(() => {
  stubEnv();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('configuration and status', () => {
  it('reports configured status without exposing secrets', () => {
    const config = getLlmConfig();
    expect(config.configured).toBe(true);
    expect(config.model).toBe('mock-model');
    expect(config.baseUrl).toBe('https://mock.local/v1');

    const status = getLlmStatus();
    expect(status).toEqual({
      configured: true,
      engine: 'llm',
      model: 'mock-model',
      provider: 'mock.local',
    });
    expect(JSON.stringify(status)).not.toContain('test-key');
  });

  it('stays on the local engine when no API key is provided', async () => {
    stubEnv({ LLM_API_KEY: '', LLM_BASE_URL: 'https://mock.local/v1', LLM_MODEL: 'mock-model' });
    expect(getLlmConfig().configured).toBe(false);
    expect(getLlmStatus()).toEqual({
      configured: false,
      engine: 'local',
      model: null,
      provider: null,
    });
    await expect(generateWithLlm({ topic: 'Rust ownership', type: 'course' })).rejects.toMatchObject({
      code: 'llm_not_configured',
      status: 503,
    });
  });

  it('parses optional headers, JSON mode and numeric limits', () => {
    stubEnv({
      LLM_JSON_MODE: 'off',
      LLM_EXTRA_HEADERS: '{"HTTP-Referer":"http://localhost:4173","X-Title":"Skilltrail"}',
      LLM_MAX_TOKENS: '999999',
      LLM_TEMPERATURE: '9',
    });
    const config = getLlmConfig();
    expect(config.jsonMode).toBe(false);
    expect(config.extraHeaders).toEqual({
      'HTTP-Referer': 'http://localhost:4173',
      'X-Title': 'Skilltrail',
    });
    expect(config.maxTokens).toBe(16000);
    expect(config.temperature).toBe(2);
  });
});

describe('prompt construction', () => {
  it('requests JSON and includes the goal plus the type-specific schema', () => {
    const tokens = {
      course: 'modules',
      roadmap: 'stages',
      guide: 'sections',
      quiz: 'questions',
    };

    for (const [type, token] of Object.entries(tokens)) {
      const messages = buildMessages('Rust ownership', type);
      expect(messages).toHaveLength(2);
      expect(messages[0].role).toBe('system');
      expect(messages[0].content).toMatch(/JSON/);
      expect(messages[0].content).toMatch(/Simplified Chinese/);
      expect(messages[1].role).toBe('user');
      expect(messages[1].content).toContain('"""Rust ownership"""');
      expect(messages[1].content).toContain(token);
    }
  });
});

describe('JSON extraction', () => {
  it('accepts fenced JSON and JSON embedded in prose', () => {
    expect(extractJsonObject('```json\n{"title":"Hello"}\n```')).toEqual({ title: 'Hello' });
    expect(extractJsonObject('Here is the outline: {"title":"Hello"} thanks')).toEqual({
      title: 'Hello',
    });
  });

  it('recovers JSON from fenced blocks with prose and stray braces around it', () => {
    const fencedWithProse =
      'Sure! Here is the result:\n```json\n{"title":"Hello"}\n```\nLet me know if {anything} else is needed.';
    expect(extractJsonObject(fencedWithProse)).toEqual({ title: 'Hello' });
    expect(extractJsonObject('preface {"title":"A {brace} in a string"} then {not valid json}')).toEqual({
      title: 'A {brace} in a string',
    });
  });

  it('rejects arrays, plain text and empty responses', () => {
    expect(() => extractJsonObject('[1,2,3]')).toThrow(LlmOutputError);
    expect(() => extractJsonObject('not json at all')).toThrow(LlmOutputError);
    expect(() => extractJsonObject('   ')).toThrow(LlmOutputError);
    expect(() => extractJsonObject(null)).toThrow(LlmOutputError);
  });
});

describe('payload normalization', () => {
  it('builds a complete course item', () => {
    const item = normalizeLlmItem('course', coursePayload(), 'Rust ownership');
    expect(item.type).toBe('course');
    expect(item.id).toMatch(/^course-/);
    expect(item.packId).toBe('llm');
    expect(item.topic).toBe('Rust ownership');
    expect(item.title).toBe('Rust Ownership, Clearly');
    expect(item.level).toBe('Intermediate');
    expect(item.category).toBe('Development');
    expect(item.tags).toEqual(['Rust', 'Ownership', 'Memory']);
    expect(item.modules).toHaveLength(2);
    expect(item.modules.flatMap((module) => module.lessons)).toHaveLength(4);
    expect(item.estimatedMinutes).toBe(130);
    expect(item.progress).toEqual({ completedLessonIds: [] });
    expect(Number.isNaN(Date.parse(item.createdAt))).toBe(false);
    expect(item.modules[0].lessons[0].id).toBe(`${item.id}-m0-l0`);
    expect(item.modules[1].lessons[1].paragraphs.length).toBeGreaterThanOrEqual(2);
  });

  it('builds a roadmap with nested nodes flattened and resources sanitized', () => {
    const item = normalizeLlmItem('roadmap', roadmapPayload(), 'Rust borrowing');
    expect(item.type).toBe('roadmap');
    expect(item.stages).toHaveLength(2);
    expect(item.nodes).toHaveLength(4);
    for (const node of item.nodes) {
      expect(item.stages.some((stage) => stage.id === node.stageId)).toBe(true);
    }
    expect(item.nodes[0].resources).toEqual([
      { label: 'The Rust Book', url: 'https://doc.rust-lang.org/book/' },
    ]);
    expect(item.nodes[1].resources).toHaveLength(1);
    expect(item.nodes[2].resources).toEqual([]);
    expect(item.estimatedMinutes).toBe(170);
    expect(item.progress).toEqual({ completedNodeIds: [] });
  });

  it('builds a guide with code, fallback callouts and outcomes', () => {
    const payload = guidePayload();
    delete payload.sections[1].callout;
    delete payload.outcomes;
    const item = normalizeLlmItem('guide', payload, 'Rust ownership');
    expect(item.type).toBe('guide');
    expect(item.sections).toHaveLength(3);
    expect(item.sections[0].code).toEqual({
      language: 'rust',
      label: 'A move in three lines',
      code: payload.sections[0].code.code,
    });
    expect(item.sections[1].code).toBeUndefined();
    expect(item.sections[1].callout.tone).toBe('tip');
    expect(item.sections[1].callout.title).toBe('Try it now');
    expect(item.outcomes).toHaveLength(3);
    expect(item.outcomes[0]).toContain('Explain');
    expect(item.estimatedMinutes).toBe(14);
    expect(item.progress).toEqual({ readSectionIds: [] });
  });

  it('builds a quiz with a pass score and initial progress', () => {
    const item = normalizeLlmItem('quiz', quizPayload(), 'Rust ownership');
    expect(item.type).toBe('quiz');
    expect(item.passScore).toBe(70);
    expect(item.questions).toHaveLength(3);
    expect(item.questions[0].answerIndex).toBe(1);
    expect(item.estimatedMinutes).toBe(6);
    expect(item.progress).toEqual({ attempts: 0, bestScore: null, lastScore: null });
  });

  it('rejects malformed structures that would break the UI', () => {
    const course = coursePayload();
    course.modules = course.modules.slice(0, 1);
    expect(() => normalizeLlmItem('course', course, 'Rust')).toThrow(/at least 2 modules/);

    const roadmap = roadmapPayload();
    roadmap.stages[0].nodes[0].title = '';
    expect(() => normalizeLlmItem('roadmap', roadmap, 'Rust')).toThrow(/title/);

    const guide = guidePayload();
    guide.sections[0].paragraphs = [];
    expect(() => normalizeLlmItem('guide', guide, 'Rust')).toThrow(/at least one paragraph/);

    const shortOptions = quizPayload();
    shortOptions.questions[0].options = ['Only one', 'Only two'];
    expect(() => normalizeLlmItem('quiz', shortOptions, 'Rust')).toThrow(/exactly 4/);

    const duplicateOptions = quizPayload();
    duplicateOptions.questions[0].options = ['Same', 'same', 'Other', 'Another'];
    expect(() => normalizeLlmItem('quiz', duplicateOptions, 'Rust')).toThrow(/distinct/);

    const badAnswer = quizPayload();
    badAnswer.questions[0].answerIndex = 4;
    expect(() => normalizeLlmItem('quiz', badAnswer, 'Rust')).toThrow(/answerIndex/);

    expect(() => normalizeLlmItem('course', [], 'Rust')).toThrow(LlmOutputError);
  });
});

describe('generateWithLlm', () => {
  it('calls an OpenAI-compatible endpoint and returns a normalized item', async () => {
    const fetchMock = vi.fn(async () => chatResponse(JSON.stringify(guidePayload())));
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateWithLlm({ topic: 'Rust ownership', type: 'guide' });
    expect(result.model).toBe('mock-model');
    expect(result.item.type).toBe('guide');
    expect(result.item.title).toBe('Rust Ownership: A Field Guide');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://mock.local/v1/chat/completions');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer test-key');
    const sent = JSON.parse(init.body);
    expect(sent.model).toBe('mock-model');
    expect(sent.temperature).toBe(0.4);
    expect(sent.max_tokens).toBe(4500);
    expect(sent.response_format).toEqual({ type: 'json_object' });
    expect(sent.messages[0].role).toBe('system');
  });

  it('retries without response_format when the provider rejects JSON mode', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: 'response_format is unsupported' } }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(chatResponse(JSON.stringify(quizPayload())));
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateWithLlm({ topic: 'Rust ownership', type: 'quiz' });
    expect(result.item.questions).toHaveLength(3);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondBody = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(secondBody.response_format).toBeUndefined();
    expect(secondBody.model).toBe('mock-model');
  });

  it('drops optional generation parameters when a provider rejects them', async () => {
    const rejected = () =>
      new Response(JSON.stringify({ error: { message: 'unsupported parameter' } }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(rejected())
      .mockResolvedValueOnce(rejected())
      .mockResolvedValueOnce(chatResponse(JSON.stringify(quizPayload())));
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateWithLlm({ topic: 'Rust ownership', type: 'quiz' });
    expect(result.item.type).toBe('quiz');
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const secondBody = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(secondBody.response_format).toBeUndefined();
    expect(secondBody.max_tokens).toBe(4500);

    const thirdBody = JSON.parse(fetchMock.mock.calls[2][1].body);
    expect(Object.keys(thirdBody).sort()).toEqual(['messages', 'model']);
    expect(thirdBody.model).toBe('mock-model');
  });

  it('asks the model to repair invalid JSON or invalid structure once', async () => {
    const badJson = vi
      .fn()
      .mockResolvedValueOnce(chatResponse('Here is the outline: not valid JSON'))
      .mockResolvedValueOnce(chatResponse(JSON.stringify(coursePayload())));
    vi.stubGlobal('fetch', badJson);
    const first = await generateWithLlm({ topic: 'Rust ownership', type: 'course' });
    expect(first.item.type).toBe('course');
    expect(badJson).toHaveBeenCalledTimes(2);
    const repairBody = JSON.parse(badJson.mock.calls[1][1].body);
    expect(repairBody.messages.at(-1).content).toMatch(/previous reply was invalid/i);

    const badShape = vi
      .fn()
      .mockResolvedValueOnce(chatResponse(JSON.stringify({ title: 'Broken', modules: [] })))
      .mockResolvedValueOnce(chatResponse(JSON.stringify(coursePayload())));
    vi.stubGlobal('fetch', badShape);
    const second = await generateWithLlm({ topic: 'Rust ownership', type: 'course' });
    expect(second.item.modules).toHaveLength(2);
    expect(badShape).toHaveBeenCalledTimes(2);
    const shapeRepairBody = JSON.parse(badShape.mock.calls[1][1].body);
    expect(shapeRepairBody.messages.at(-1).content).toMatch(/did not match|invalid/i);
  });

  it('fails cleanly after two unusable responses', async () => {
    const fetchMock = vi.fn(async () => chatResponse('still not json'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(generateWithLlm({ topic: 'Rust ownership', type: 'course' })).rejects.toMatchObject({
      code: 'llm_invalid_output',
      status: 502,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('maps provider authentication failures without retrying', async () => {
    const fetchMock = vi.fn().mockResolvedValue(chatResponse('', 401));
    vi.stubGlobal('fetch', fetchMock);
    await expect(generateWithLlm({ topic: 'Rust ownership', type: 'course' })).rejects.toMatchObject({
      code: 'llm_auth',
      status: 502,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('passes extra provider headers through', async () => {
    stubEnv({ LLM_EXTRA_HEADERS: '{"X-Title":"Skilltrail"}' });
    const fetchMock = vi.fn(async () => chatResponse(JSON.stringify(quizPayload())));
    vi.stubGlobal('fetch', fetchMock);
    await generateWithLlm({ topic: 'Rust ownership', type: 'quiz' });
    expect(fetchMock.mock.calls[0][1].headers['X-Title']).toBe('Skilltrail');
  });
});

describe('progressive outlines', () => {
  it('normalizes every type into a shell without detail bodies', () => {
    const course = normalizeOutlineItem('course', courseOutlinePayload(), 'Rust ownership', 'zh');
    expect(course.language).toBe('zh');
    expect(course.estimatedMinutes).toBe(130);
    expect(course.modules).toHaveLength(2);
    expect(course.modules[0].lessons[0]).toMatchObject({
      title: 'Moves, copies and clones',
      paragraphs: [],
      practice: '',
      detailLoaded: false,
    });
    expect(course.modules[0].lessons[0].keyPoints).toEqual([
      'Moves, copies and clones',
      'See why assignment sometimes moves a value and when an explicit clone is justified.',
    ]);
    expect(course.progress).toEqual({ completedLessonIds: [] });

    const roadmap = normalizeOutlineItem('roadmap', roadmapOutlinePayload(), 'Rust borrowing', 'en');
    expect(roadmap.stages).toHaveLength(2);
    expect(roadmap.nodes).toHaveLength(4);
    expect(roadmap.nodes[0]).toMatchObject({
      detailLoaded: false,
      practice: '',
      why: '',
      resources: [],
    });
    expect(roadmap.estimatedMinutes).toBe(170);

    const guide = normalizeOutlineItem('guide', guideOutlinePayload(), 'Rust', 'zh');
    expect(guide.sections[0]).toMatchObject({
      detailLoaded: false,
      paragraphs: [],
      bullets: [],
    });
    expect(guide.sections[0].callout).toBeUndefined();
    expect(guide.outcomes.length).toBeGreaterThanOrEqual(3);
    expect(guide.language).toBe('zh');

    const quiz = normalizeOutlineItem(
      'quiz',
      {
        title: 'Rust Check',
        description: 'Five quick checks.',
        level: 'Advanced',
        category: 'Development',
        tags: ['Rust'],
      },
      'Rust',
      'en',
    );
    expect(quiz).toMatchObject({
      type: 'quiz',
      questions: [],
      questionCount: 5,
      passScore: 70,
      estimatedMinutes: 10,
    });
    expect(quiz.progress).toEqual({ attempts: 0, bestScore: null, lastScore: null });
  });

  it('rejects outlines that are too small to be useful', () => {
    const oneModule = courseOutlinePayload();
    oneModule.modules = oneModule.modules.slice(0, 1);
    expect(() => normalizeOutlineItem('course', oneModule, 'Rust')).toThrow(/at least 2 modules/);

    const shortRoadmap = roadmapOutlinePayload();
    shortRoadmap.stages[0].nodes = shortRoadmap.stages[0].nodes.slice(0, 1);
    expect(() => normalizeOutlineItem('roadmap', shortRoadmap, 'Rust')).toThrow(/at least 2 nodes/);

    const shortGuide = guideOutlinePayload();
    shortGuide.sections = shortGuide.sections.slice(0, 1);
    expect(() => normalizeOutlineItem('guide', shortGuide, 'Rust')).toThrow(/at least 3 sections/);
  });

  it('builds language-aware outline and detail prompts', () => {
    const zhFull = buildMessages('Rust ownership', 'course', 'zh');
    expect(zhFull[0].content).toContain('Write all learner-facing text in Simplified Chinese');

    const enOutline = buildOutlineMessages('Rust ownership', 'course', 'en');
    expect(enOutline[0].content).toContain('outline-only');
    expect(enOutline[0].content).toContain('Write all learner-facing text in English');
    expect(enOutline[1].content).toContain('keyPoints');
    expect(enOutline[1].content).not.toContain('"paragraphs":');
    expect(enOutline[1].content).toContain('3-4 modules');
    expect(enOutline[1].content).toContain('9-12 lessons');

    const curriculumOutline = buildOutlineMessages('初中一年级物理', 'course', 'zh');
    expect(curriculumOutline[1].content).toContain('4-5 modules');
    expect(curriculumOutline[1].content).toContain('16-20 lessons');
    const customOutline = buildOutlineMessages('帮我做一个两周的面试速成计划', 'course', 'zh');
    expect(customOutline[1].content).toContain('2-3 modules');
    expect(customOutline[1].content).toContain('4-9 lessons');
    expect(buildOutlineMessages('Rust ownership', 'quiz', 'en')[1].content).toContain('questionCount');

    const standardBrief = buildOutlineMessages('Rust ownership', 'course', 'en', null, {
      duration: '2–4 weeks',
    });
    expect(standardBrief[1].content).toContain('3 modules');
    expect(standardBrief[1].content).toContain('2 lessons per module');
    expect(standardBrief[1].content).toContain('6 lessons total');
    const broadBrief = buildOutlineMessages('React', 'course', 'en', null, {
      duration: '2–4 weeks',
    });
    expect(broadBrief[1].content).toContain('3 modules');
    expect(broadBrief[1].content).toContain('3 lessons per module');
    expect(broadBrief[1].content).toContain('9 lessons total');
    const shortBroadBrief = buildOutlineMessages('React', 'course', 'en', null, {
      duration: '1 week',
    });
    expect(shortBroadBrief[1].content).toContain('6 lessons total');
    const longCurriculum = buildOutlineMessages('初中一年级物理', 'course', 'zh', null, {
      duration: '1 学期',
    });
    expect(longCurriculum[1].content).toContain('5 modules');
    expect(longCurriculum[1].content).toContain('20 lessons total');

    const research = {
      scope: classifyLearningScope('初中一年级物理'),
      label: 'official or standard curriculum topic',
      sources: [
        {
          title: '物理学',
          url: 'https://zh.wikipedia.org/wiki/物理学',
          excerpt: '物理学研究物质、能量与自然规律。',
        },
      ],
    };
    const researched = buildOutlineMessages('初中一年级物理', 'course', 'zh', research);
    expect(researched[1].content).toContain('Research notes');
    expect(researched[1].content).toContain('物理学');
    expect(researched[1].content).toContain('4-5 modules');

    const brief = {
      audience: '八年级学生',
      goal: '通过期中考试并解释生活中的物理现象',
      duration: '8 周',
    };
    const briefedOutline = buildOutlineMessages('初中一年级物理', 'course', 'zh', null, brief);
    expect(briefedOutline[1].content).toContain('Learner brief confirmed before generation');
    expect(briefedOutline[1].content).toContain('Audience: 八年级学生');
    expect(briefedOutline[1].content).toContain('Target outcome: 通过期中考试并解释生活中的物理现象');
    expect(briefedOutline[1].content).toContain('Time budget: 8 周');
    expect(briefedOutline[1].content).toContain('Keep the outline concise');

    const autoOutline = buildOutlineMessages('Rust 所有权', 'guide', 'auto');
    expect(autoOutline[0].content).toContain('Simplified Chinese for a Chinese goal');

    const detailRequest = validateDetailRequest(lessonDetailRequest({ language: 'zh', brief }));
    expect(detailRequest.language).toBe('zh');
    expect(detailRequest.brief).toEqual(brief);
    const detailMessages = buildDetailMessages(detailRequest);
    expect(detailMessages[0].content).toContain('single on-demand detail request');
    expect(detailMessages[0].content).toContain('Simplified Chinese');
    expect(detailMessages[1].content).toContain('Detail kind: lesson');
    expect(detailMessages[1].content).toContain('"table"');
    expect(detailMessages[1].content).toContain('"quote"');
    expect(detailMessages[1].content).toContain('"figure"');
    expect(detailMessages[1].content).toContain('Optional figure');
    expect(detailMessages[1].content).toContain('==highlight==');
    expect(detailMessages[1].content).toContain('++underline++');
    expect(detailMessages[1].content).toContain('KaTeX-compatible LaTeX');
    expect(detailMessages[1].content).toContain('Moves, copies and clones');
    expect(detailMessages[1].content).toContain('Detailed outline points');
    expect(detailMessages[1].content).toContain('Clone is an explicit deep copy');
  });
});

describe('on-demand detail chunks', () => {
  it('validates targets per type and fills safe defaults', () => {
    const request = validateDetailRequest(lessonDetailRequest({ language: 'zh' }));
    expect(request).toMatchObject({
      type: 'course',
      topic: 'Rust ownership',
      language: 'zh',
      level: 'Intermediate',
      target: { kind: 'lesson', moduleIndex: 0, lessonIndex: 0 },
    });

    const quiz = validateDetailRequest({
      type: 'quiz',
      topic: 'Rust ownership',
      language: 'zh',
      level: 'Advanced',
      target: {
        kind: 'quiz-question',
        questionIndex: 2,
        questionCount: 5,
        previousQuestions: ['Q1', 'Q2'],
      },
    });
    expect(quiz.target).toMatchObject({ questionIndex: 2, questionCount: 5 });
    expect(quiz.target.previousQuestions).toEqual(['Q1', 'Q2']);
    expect(quiz.level).toBe('Advanced');

    expect(() => validateDetailRequest(lessonDetailRequest({ target: { kind: 'node' } }))).toThrow(
      LlmServiceError,
    );
    expect(() =>
      validateDetailRequest(
        lessonDetailRequest({
          target: { ...lessonDetailRequest().target, kind: 'lesson', lessonTitle: '' },
        }),
      ),
    ).toThrow(/lessonTitle/);
    expect(() =>
      validateDetailRequest({
        type: 'quiz',
        topic: 'Rust',
        target: { kind: 'quiz-question', questionIndex: 5, questionCount: 5 },
      }),
    ).toThrow(/smaller/);
    expect(() =>
      validateDetailRequest({ type: 'video', topic: 'Rust', target: { kind: 'lesson' } }),
    ).toThrow(/type must be/);
  });

  it('normalizes lesson, node, guide-section and quiz-question details', () => {
    expect(
      normalizeDetailChunk('lesson', {
        paragraphs: ['第一段。', '第二段。'],
        practice: '完成一个小练习。',
      }),
    ).toEqual({ paragraphs: ['第一段。', '第二段。'], practice: '完成一个小练习。' });

    const structured = normalizeDetailChunk(
      'lesson',
      {
        practice: '完成一个小练习。',
        sections: [
          {
            heading: '栈与堆',
            paragraphs: ['第一段。', '第二段。'],
            bullets: ['要点一', '要点二'],
            steps: ['第一步', '第二步'],
            keyTerms: [{ term: '移动', definition: '所有权转移。' }],
            callout: { tone: 'insight', title: '要点', body: '先理解所有权。' },
            table: {
              caption: '移动与克隆',
              columns: ['操作', '代价'],
              rows: [
                ['移动', 'O(1)'],
                ['克隆', '复制堆'],
              ],
            },
            quote: { text: '每个值只有一个所有者。', source: 'The Rust Programming Language' },
            figure: {
              url: 'https://upload.wikimedia.org/example.png',
              alt: '栈与堆示意图',
              caption: '值的所有权位置',
            },
            code: { language: 'c', label: '示例', code: 'int main(void) { return 0; }' },
          },
          { heading: '移动语义', paragraphs: ['第三段。'] },
        ],
      },
      'zh',
    );
    expect(structured.sections).toHaveLength(2);
    expect(structured.sections[0]).toMatchObject({
      heading: '栈与堆',
      bullets: ['要点一', '要点二'],
      steps: ['第一步', '第二步'],
      keyTerms: [{ term: '移动', definition: '所有权转移。' }],
      callout: { tone: 'insight', title: '要点', body: '先理解所有权。' },
      table: {
        caption: '移动与克隆',
        columns: ['操作', '代价'],
        rows: [
          ['移动', 'O(1)'],
          ['克隆', '复制堆'],
        ],
      },
      quote: { text: '每个值只有一个所有者。', source: 'The Rust Programming Language' },
      figure: {
        url: 'https://upload.wikimedia.org/example.png',
        alt: '栈与堆示意图',
        caption: '值的所有权位置',
      },
      code: { language: 'c', label: '示例' },
    });
    expect(structured.paragraphs).toEqual(['第一段。', '第二段。', '第三段。']);

    const node = normalizeDetailChunk('node', {
      why: 'It matters.',
      practice: 'Do the thing.',
      resources: [{ label: 'Docs', url: 'https://example.com/docs' }, { label: 'Bad', url: 'ftp://x' }],
    });
    expect(node.why).toBe('It matters.');
    expect(node.resources).toEqual([{ label: 'Docs', url: 'https://example.com/docs' }]);

    const section = normalizeDetailChunk(
      'guide-section',
      {
        paragraphs: ['Para one.', 'Para two.'],
        bullets: ['Point one.', 'Point two.'],
        callout: { tone: 'warning', title: 'Careful', body: 'Watch this.' },
        code: { language: 'rust', label: 'Example', code: 'let x = 1;' },
      },
      'en',
    );
    expect(section.callout).toEqual({ tone: 'warning', title: 'Careful', body: 'Watch this.' });
    expect(section.code).toEqual({ language: 'rust', label: 'Example', code: 'let x = 1;' });

    const fallbackSection = normalizeDetailChunk(
      'guide-section',
      { paragraphs: ['Only one paragraph.'], bullets: [] },
      'zh',
    );
    expect(fallbackSection.callout.tone).toBe('tip');
    expect(fallbackSection.callout.title).toBe('现在就试试');
    expect(fallbackSection.code).toBeUndefined();

    expect(
      normalizeDetailChunk('quiz-question', {
        question: 'Q?',
        options: ['A', 'B', 'C', 'D'],
        answerIndex: 2,
        explanation: 'Because C.',
      }),
    ).toEqual({
      question: 'Q?',
      options: ['A', 'B', 'C', 'D'],
      answerIndex: 2,
      explanation: 'Because C.',
    });
  });

  it('unwraps nested detail payloads and coerces string lists', () => {
    expect(
      normalizeDetailChunk('lesson', {
        lesson: {
          paragraphs: '一段正文。',
          practice: ['先完成最小示例，', '再记录修改前后的差异。'],
        },
      }),
    ).toEqual({
      paragraphs: ['一段正文。'],
      practice: '先完成最小示例， 再记录修改前后的差异。',
    });

    expect(
      normalizeDetailChunk('node', {
        detail: {
          why: 'The pin choice affects boot behaviour.',
          practice: 'Check the datasheet for the strapping pins.',
          resources: [],
        },
      }),
    ).toMatchObject({
      why: 'The pin choice affects boot behaviour.',
      practice: 'Check the datasheet for the strapping pins.',
      resources: [],
    });

    const aliased = normalizeDetailChunk(
      'lesson',
      { paragraphs: ['一段正文。'], exercise: '做一个最小实验并记录结果。' },
      'zh',
    );
    expect(aliased.practice).toBe('做一个最小实验并记录结果。');

    const missingPractice = normalizeDetailChunk('lesson', { paragraphs: ['一段正文。'] }, 'zh');
    expect(missingPractice.practice).toContain('最小可运行示例');
  });

  it('rejects malformed detail chunks', () => {
    expect(() => normalizeDetailChunk('lesson', { paragraphs: [], practice: 'x' })).toThrow(
      /at least one paragraph/,
    );
    expect(() => normalizeDetailChunk('node', { why: '', practice: 'x' })).toThrow(/why/);
    expect(() =>
      normalizeDetailChunk('quiz-question', {
        question: 'Q?',
        options: ['A', 'B', 'C'],
        answerIndex: 0,
        explanation: 'x',
      }),
    ).toThrow(/exactly 4/);
    expect(() =>
      normalizeDetailChunk('quiz-question', {
        question: 'Q?',
        options: ['A', 'A', 'B', 'C'],
        answerIndex: 0,
        explanation: 'x',
      }),
    ).toThrow(/distinct/);
  });

  it('generateOutlineWithLlm requests only the outline and stores the requested language', async () => {
    const fetchMock = vi.fn(async () => chatResponse(JSON.stringify(courseOutlinePayload())));
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateOutlineWithLlm({
      topic: 'Rust ownership',
      type: 'course',
      language: 'zh',
    });
    expect(result.model).toBe('mock-model');
    expect(result.item.language).toBe('zh');
    expect(result.item.modules[0].lessons[0].detailLoaded).toBe(false);
    expect(result.item.modules[0].lessons[0].paragraphs).toEqual([]);

    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.messages[0].content).toContain('outline-only');
    expect(sent.messages[0].content).toContain('Simplified Chinese');
    expect(sent.messages[1].content).toContain('outline-only');
    expect(sent.messages[1].content).toContain('Rust ownership');
  });

  it('generateDetailWithLlm sends one target and returns only that chunk', async () => {
    const chunk = {
      paragraphs: ['所有权规则在编译期检查。', '克隆应当是有意识的选择。'],
      practice: '写三个分别转移、借用和克隆所有权的函数。',
    };
    const fetchMock = vi.fn(async () => chatResponse(JSON.stringify(chunk)));
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateDetailWithLlm(lessonDetailRequest({ language: 'zh' }));
    expect(result.model).toBe('mock-model');
    expect(result.detail).toEqual(chunk);

    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.max_tokens).toBeLessThanOrEqual(4500);
    expect(sent.messages[0].content).toContain('Simplified Chinese');
    expect(sent.messages[1].content).toContain('Detail kind: lesson');
    expect(sent.messages[1].content).toContain('Moves, copies and clones');
    expect(sent.messages[1].content).toContain('Ownership basics');
  });
});

function exerciseRequest(overrides = {}) {
  return {
    topic: 'ESP32 固件开发',
    itemTitle: 'ESP32 固件开发',
    language: 'zh',
    level: 'Intermediate',
    moduleTitle: '硬件选型与开发环境',
    moduleSummary: '识别芯片限制并搭好工具链。',
    lessonTitle: 'ESP32 系列芯片与引脚约束',
    lessonSummary: '区分芯片资源并避开保留引脚。',
    keyPoints: [
      'GPIO 34–39 只能输入且没有内部上下拉',
      'GPIO 6–11 通常连接 SPI Flash',
      'GPIO 0/2/12/15 是 strapping 引脚',
    ],
    ...overrides,
  };
}

function exerciseSetPayload() {
  return {
    exercises: [
      {
        question: '经典 ESP32 上哪组 GPIO 只能输入？',
        options: ['GPIO 0–3', 'GPIO 6–11', 'GPIO 34–39', 'GPIO 25–27'],
        answerIndex: 2,
        explanation: 'GPIO 34–39 只能输入且没有内部上下拉；GPIO 6–11 通常连接 SPI Flash。',
      },
      {
        question: '把 GPIO 6–11 用作普通输出最可能出现什么问题？',
        options: ['Flash 访问异常', 'Wi-Fi 速度变快', 'ADC 精度提高', 'CPU 频率翻倍'],
        answerIndex: 0,
        explanation: '这些引脚通常连接外部 SPI Flash，挪作普通 IO 会干扰程序读取。',
      },
      {
        question: '为什么复位时必须小心 GPIO 0 和 GPIO 2 的外部电平？',
        options: [
          '它们只影响 LED 亮度',
          '它们是启动配置引脚，电平会影响启动模式',
          '它们只能用作 I2C',
          '它们没有复用功能',
        ],
        answerIndex: 1,
        explanation: 'strapping 引脚在复位时被采样，外部电路拉错电平会让芯片进入错误启动模式。',
      },
    ],
    followUpQuestions: [
      'GPIO 34–39 为什么没有内部上拉？',
      'ESP32-S3 的引脚约束和经典 ESP32 有什么不同？',
      '如何做一张可维护的引脚预算表？',
    ],
  };
}

describe('lesson exercise sets', () => {
  it('builds an exercise prompt from the detailed outline', () => {
    const request = validateExerciseRequest(
      exerciseRequest({
        brief: {
          audience: '嵌入式初学者',
          goal: '能独立完成 ESP32 固件项目',
          duration: '4 周',
        },
      }),
    );
    expect(request.language).toBe('zh');
    expect(request.keyPoints).toHaveLength(3);
    expect(request.brief?.audience).toBe('嵌入式初学者');
    const messages = buildExerciseMessages(request);
    expect(messages[0].content).toContain('Simplified Chinese');
    expect(messages[0].content).toContain('assessment author');
    expect(messages[1].content).toContain('Audience: 嵌入式初学者');
    expect(messages[1].content).toContain('Target outcome: 能独立完成 ESP32 固件项目');
    expect(messages[1].content).toContain('Question-set requirements');
    expect(messages[1].content).toContain('exactly 3 exercises');
    expect(messages[1].content).toContain('GPIO 34–39');
    expect(messages[1].content).toContain('followUpQuestions');
    expect(messages[1].content).toContain('answerIndex');

    const more = validateExerciseRequest(
      exerciseRequest({
        count: 5,
        previousQuestions: ['已有的第一题', '已有的第二题'],
      }),
    );
    expect(more.count).toBe(5);
    expect(more.previousQuestions).toEqual(['已有的第一题', '已有的第二题']);
    const moreMessages = buildExerciseMessages(more);
    expect(moreMessages[1].content).toContain('exactly 5 exercises');
    expect(moreMessages[1].content).toContain('already has these questions');
    expect(moreMessages[1].content).toContain('已有的第一题');
    expect(moreMessages[1].content).toContain('已有的第二题');
  });

  it('normalizes a question set and rejects sets that are too small', () => {
    const result = normalizeExerciseSet(exerciseSetPayload());
    expect(result.exercises).toHaveLength(3);
    expect(result.exercises[0]).toMatchObject({
      question: '经典 ESP32 上哪组 GPIO 只能输入？',
      options: ['GPIO 0–3', 'GPIO 6–11', 'GPIO 34–39', 'GPIO 25–27'],
      answerIndex: 2,
    });
    expect(result.followUpQuestions).toHaveLength(3);
    expect(() =>
      normalizeExerciseSet({ exercises: exerciseSetPayload().exercises.slice(0, 1) }),
    ).toThrow(/at least 2/);
    expect(() =>
      normalizeExerciseSet({
        exercises: [
          {
            question: 'Broken options',
            options: ['A', 'A', 'B', 'C'],
            answerIndex: 0,
            explanation: 'Not valid.',
          },
        ],
      }),
    ).toThrow(/at least 2/);
  });

  it('generateExercisesWithLlm sends the outline and returns the normalized set', async () => {
    const fetchMock = vi.fn(async () => chatResponse(JSON.stringify(exerciseSetPayload())));
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateExercisesWithLlm(exerciseRequest());
    expect(result.model).toBe('mock-model');
    expect(result.exercises).toHaveLength(3);
    expect(result.followUpQuestions).toHaveLength(3);

    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.max_tokens).toBeLessThanOrEqual(4500);
    expect(sent.messages[0].content).toContain('Simplified Chinese');
    expect(sent.messages[1].content).toContain('Detailed outline points');
    expect(sent.messages[1].content).toContain('GPIO 0/2/12/15');
  });
});

function chatRequest(overrides = {}) {
  return {
    messages: [{ role: 'user', content: '为什么 GPIO 34–39 只能输入？' }],
    context: {
      topic: 'ESP32 固件开发',
      itemTitle: 'ESP32 固件开发',
      level: 'Intermediate',
      language: 'zh',
      moduleTitle: '硬件选型与开发环境',
      lessonTitle: 'ESP32 系列芯片与引脚约束',
      lessonSummary: '区分芯片资源并避开保留引脚。',
      keyPoints: ['GPIO 34–39 只能输入且没有内部上下拉'],
      content: 'ESP32 的部分 GPIO 只能作为输入使用。',
      practice: '整理引脚预算表。',
    },
    ...overrides,
  };
}

describe('AI tutor chat', () => {
  it('validates messages and grounds the tutor in the lesson context', () => {
    const request = validateChatRequest(chatRequest());
    expect(request.language).toBe('zh');
    expect(request.lessonTitle).toBe('ESP32 系列芯片与引脚约束');
    expect(request.keyPoints).toEqual(['GPIO 34–39 只能输入且没有内部上下拉']);
    const messages = buildChatMessages(request);
    expect(messages[0].role).toBe('system');
    expect(messages[0].content).toContain('AI tutor embedded beside a course lesson');
    expect(messages[0].content).toContain('GPIO 34–39 只能输入且没有内部上下拉');
    expect(messages[0].content).toContain('ESP32 的部分 GPIO 只能作为输入使用。');
    expect(messages[1]).toEqual({ role: 'user', content: '为什么 GPIO 34–39 只能输入？' });

    expect(() =>
      validateChatRequest(
        chatRequest({ messages: [{ role: 'assistant', content: '先有答案，没有问题。' }] }),
      ),
    ).toThrow(/ending with a user message/);
    expect(() =>
      validateChatRequest(
        chatRequest({ messages: [{ role: 'user', content: '   ' }] }),
      ),
    ).toThrow(/ending with a user message/);
  });

  it('grows the token budget once if a reasoning provider truncates its answer', async () => {
    const truncated = new Response(
      JSON.stringify({
        choices: [{ message: { content: '' }, finish_reason: 'length' }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(truncated)
      .mockResolvedValueOnce(
        chatResponse(JSON.stringify({ paragraphs: ['一次完整回答。'], practice: '做一个小实验。' })),
      );
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateDetailWithLlm(lessonDetailRequest({ language: 'zh' }));
    expect(result.detail.paragraphs).toEqual(['一次完整回答。']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const first = JSON.parse(fetchMock.mock.calls[0][1].body);
    const second = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(first.max_tokens).toBe(4500);
    expect(second.max_tokens).toBeGreaterThan(first.max_tokens);
  });

  it('generateChatReply uses plain text mode and returns the reply', async () => {
    const fetchMock = vi.fn(async () => chatResponse('GPIO 34–39 是仅输入引脚，没有内部上下拉。'));
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateChatReply(chatRequest());
    expect(result.model).toBe('mock-model');
    expect(result.reply).toBe('GPIO 34–39 是仅输入引脚，没有内部上下拉。');

    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.response_format).toBeUndefined();
    expect(sent.max_tokens).toBeLessThanOrEqual(4500);
    expect(sent.messages[0].content).toContain('Use the lesson context below');
    expect(sent.messages[1]).toEqual({ role: 'user', content: '为什么 GPIO 34–39 只能输入？' });
  });
});
