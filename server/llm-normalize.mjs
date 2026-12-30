import { randomUUID } from 'node:crypto';
import { CATEGORIES, LEARNING_TYPES, LlmOutputError, LlmServiceError } from './llm-config.mjs';
import { resolveLanguage } from './llm-language.mjs';

function asRecord(value, field = 'response') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new LlmOutputError(`Expected "${field}" to be a JSON object.`);
  }
  return value;
}

export function cleanString(value, max = 2000) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/\r\n/g, '\n').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function requireText(value, field, max = 1000) {
  const text = cleanString(value, max);
  if (!text) throw new LlmOutputError(`Missing or empty "${field}".`);
  return text;
}

export function optionalText(value, fallback, max = 1000) {
  return cleanString(value, max) || fallback;
}

function outlineKeyPoints(value, field, { min = 2, max = 6 } = {}) {
  const points = textList(value, { maxItems: max, maxLength: 260 });
  if (points.length < min) {
    throw new LlmOutputError(`"${field}" needs at least ${min} concrete outline points.`);
  }
  return points;
}

export function textList(value, { maxItems = 8, maxLength = 1600 } = {}) {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => cleanString(entry, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function clampInt(value, fallback, min, max) {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

export function normalizeLevel(value) {
  const lower = String(value ?? '').trim().toLowerCase();
  if (lower === 'advanced' || lower.includes('adv')) return 'Advanced';
  if (lower === 'intermediate' || lower.includes('inter')) return 'Intermediate';
  if (lower === 'beginner' || lower.includes('beg')) return 'Beginner';
  return 'Beginner';
}

function normalizeCategory(value) {
  const text = String(value ?? '').trim();
  if (CATEGORIES.includes(text)) return text;
  const lower = text.toLowerCase();
  if (!lower) return 'General';
  if (lower.includes('security')) return 'Security';
  if (
    lower.includes('search') ||
    lower.includes('growth') ||
    lower.includes('marketing') ||
    lower.includes('seo')
  ) {
    return 'Search & Growth';
  }
  if (lower.includes('infra') || lower.includes('devops') || lower.includes('cloud') || lower.includes('sre')) {
    return 'Infrastructure';
  }
  if (
    lower.includes('data') ||
    lower.includes('machine learning') ||
    lower.includes('artificial intelligence') ||
    /(^|[^a-z])ai([^a-z]|$)/.test(lower) ||
    /(^|[^a-z])ml([^a-z]|$)/.test(lower)
  ) {
    return 'Data & AI';
  }
  if (lower.includes('dev') || lower.includes('program') || lower.includes('software') || lower.includes('web')) {
    return 'Development';
  }
  return 'General';
}

function normalizeTags(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const tags = [];
  for (const entry of value) {
    const text = cleanString(entry, 32);
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(text);
    if (tags.length >= 5) break;
  }
  return tags;
}

function normalizeResources(value) {
  if (!Array.isArray(value)) return [];
  const resources = [];
  const seen = new Set();

  for (const entry of value.slice(0, 6)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    let url;
    try {
      url = new URL(String(entry.url ?? '').trim());
    } catch {
      continue;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
    if (seen.has(url.href)) continue;
    seen.add(url.href);
    const label = cleanString(entry.label, 120) || url.hostname.replace(/^www\./, '');
    resources.push({ label, url: url.href });
    if (resources.length >= 4) break;
  }

  return resources;
}

function normalizeBase(type, raw, topic, language = 'auto') {
  const cleanTopic = cleanString(topic, 140) || 'Learning goal';
  const resolvedLanguage = resolveLanguage(language, cleanTopic);
  const id = `${type}-${randomUUID()}`;
  const now = new Date().toISOString();
  const title = optionalText(raw.title, cleanTopic, 140);
  const fallbackDescription =
    resolvedLanguage === 'zh'
      ? `为「${title}」量身定制的${type === 'course' ? '课程' : type === 'roadmap' ? '学习路线图' : type === 'guide' ? '指南' : '测验'}。`
      : `A personalized ${type} generated for “${title}”.`;

  return {
    id,
    type,
    topic: cleanTopic,
    title,
    description: optionalText(raw.description, fallbackDescription, 700),
    level: normalizeLevel(raw.level),
    estimatedMinutes: 0,
    tags: normalizeTags(raw.tags),
    packId: 'llm',
    category: normalizeCategory(raw.category),
    language: resolvedLanguage,
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
  };
}

function normalizeCourse(base, raw) {
  if (!Array.isArray(raw.modules)) {
    throw new LlmOutputError('"modules" must be an array.');
  }
  if (raw.modules.length < 2) {
    throw new LlmOutputError('"modules" must contain at least 2 modules.');
  }

  const modules = raw.modules.slice(0, 6).map((moduleEntry, moduleIndex) => {
    const module = asRecord(moduleEntry, `modules[${moduleIndex}]`);
    if (!Array.isArray(module.lessons)) {
      throw new LlmOutputError(`"modules[${moduleIndex}].lessons" must be an array.`);
    }
    if (module.lessons.length < 2) {
      throw new LlmOutputError(`"modules[${moduleIndex}].lessons" needs at least 2 lessons.`);
    }

    const title = requireText(module.title, `modules[${moduleIndex}].title`, 140);
    const moduleId = `${base.id}-m${moduleIndex}`;

    const lessons = module.lessons.slice(0, 6).map((lessonEntry, lessonIndex) => {
      const field = `modules[${moduleIndex}].lessons[${lessonIndex}]`;
      const lesson = asRecord(lessonEntry, field);
      const lessonTitle = requireText(lesson.title, `${field}.title`, 160);
      const summary = requireText(lesson.summary, `${field}.summary`, 500);
      const paragraphs = textList(lesson.paragraphs, { maxItems: 5, maxLength: 1600 });
      return {
        id: `${moduleId}-l${lessonIndex}`,
        title: lessonTitle,
        summary,
        minutes: clampInt(lesson.minutes, 25, 10, 90),
        paragraphs: paragraphs.length > 0 ? paragraphs : [summary],
        practice: optionalText(
          lesson.practice,
          `Apply “${lessonTitle}” in a small, self-contained exercise.`,
          500,
        ),
      };
    });

    return {
      id: moduleId,
      title,
      summary: optionalText(module.summary, `Lessons for ${title}.`, 500),
      lessons,
    };
  });

  const estimatedMinutes = modules.reduce(
    (sum, module) => sum + module.lessons.reduce((inner, lesson) => inner + lesson.minutes, 0),
    0,
  );

  return {
    ...base,
    type: 'course',
    estimatedMinutes,
    modules,
    progress: { completedLessonIds: [] },
  };
}

function normalizeRoadmap(base, raw) {
  if (!Array.isArray(raw.stages)) {
    throw new LlmOutputError('"stages" must be an array.');
  }
  if (raw.stages.length < 2) {
    throw new LlmOutputError('"stages" must contain at least 2 stages.');
  }

  const stages = [];
  const nodes = [];

  raw.stages.slice(0, 6).forEach((stageEntry, stageIndex) => {
    const stage = asRecord(stageEntry, `stages[${stageIndex}]`);
    if (!Array.isArray(stage.nodes)) {
      throw new LlmOutputError(`"stages[${stageIndex}].nodes" must be an array.`);
    }
    if (stage.nodes.length < 2) {
      throw new LlmOutputError(`"stages[${stageIndex}].nodes" needs at least 2 nodes.`);
    }

    const stageId = `${base.id}-s${stageIndex}`;
    const stageTitle = requireText(stage.title, `stages[${stageIndex}].title`, 140);
    stages.push({
      id: stageId,
      title: stageTitle,
      summary: optionalText(stage.summary, `Milestones for ${stageTitle}.`, 500),
    });

    stage.nodes.slice(0, 6).forEach((nodeEntry, nodeIndex) => {
      const field = `stages[${stageIndex}].nodes[${nodeIndex}]`;
      const node = asRecord(nodeEntry, field);
      const nodeTitle = requireText(node.title, `${field}.title`, 160);
      nodes.push({
        id: `${base.id}-n${stageIndex}-${nodeIndex}`,
        stageId,
        title: nodeTitle,
        summary: requireText(node.summary, `${field}.summary`, 500),
        minutes: clampInt(node.minutes, 45, 15, 180),
        practice: optionalText(
          node.practice,
          `Apply “${nodeTitle}” in a small, self-contained exercise.`,
          500,
        ),
        why: optionalText(
          node.why,
          `This milestone builds a foundation for the “${stageTitle}” stage.`,
          500,
        ),
        resources: normalizeResources(node.resources),
      });
    });
  });

  if (nodes.length < 4) {
    throw new LlmOutputError('The roadmap needs at least 4 milestones.');
  }

  const estimatedMinutes = nodes.reduce((sum, node) => sum + node.minutes, 0);

  return {
    ...base,
    type: 'roadmap',
    estimatedMinutes,
    stages,
    nodes,
    progress: { completedNodeIds: [] },
  };
}

function normalizeCallout(value, fallbackTitle, fallbackBody) {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const toneValue = String(raw.tone ?? '').trim().toLowerCase();
  const tone = ['tip', 'insight', 'warning'].includes(toneValue) ? toneValue : 'tip';
  return {
    tone,
    title: optionalText(raw.title, fallbackTitle, 120),
    body: optionalText(raw.body, fallbackBody, 600),
  };
}

function normalizeCode(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const code = cleanString(value.code, 6000);
  if (!code) return undefined;
  return {
    language: optionalText(value.language, 'text', 24),
    label: optionalText(value.label, 'Example', 120),
    code,
  };
}

function normalizeLessonTable(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const columns = textList(value.columns, { maxItems: 6, maxLength: 100 });
  if (columns.length < 2) return undefined;
  const rows = [];
  for (const rawRow of Array.isArray(value.rows) ? value.rows.slice(0, 10) : []) {
    if (!Array.isArray(rawRow)) continue;
    const cells = columns.map((_, index) => cleanString(rawRow[index], 320));
    if (cells.some(Boolean)) rows.push(cells);
  }
  if (rows.length === 0) return undefined;
  const caption = cleanString(value.caption, 160);
  return { ...(caption ? { caption } : {}), columns, rows };
}

function normalizeLessonQuote(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const text = cleanString(value.text ?? value.quote, 900);
  if (!text) return undefined;
  const source = cleanString(value.source ?? value.attribution, 200);
  return { text, ...(source ? { source } : {}) };
}

function normalizeLessonFigure(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const url = cleanString(value.url ?? value.src, 1200);
  if (!/^https?:\/\//i.test(url)) return undefined;
  const alt = cleanString(value.alt ?? value.altText, 240);
  if (!alt) return undefined;
  const caption = cleanString(value.caption, 300);
  return { url, alt, ...(caption ? { caption } : {}) };
}

function normalizeGuide(base, raw) {
  if (!Array.isArray(raw.sections)) {
    throw new LlmOutputError('"sections" must be an array.');
  }
  if (raw.sections.length < 3) {
    throw new LlmOutputError('"sections" must contain at least 3 sections.');
  }

  const sections = raw.sections.slice(0, 10).map((sectionEntry, sectionIndex) => {
    const field = `sections[${sectionIndex}]`;
    const section = asRecord(sectionEntry, field);
    const sectionTitle = requireText(section.title, `${field}.title`, 160);
    const paragraphs = textList(section.paragraphs, { maxItems: 6, maxLength: 2000 });
    if (paragraphs.length === 0) {
      throw new LlmOutputError(`"${field}.paragraphs" needs at least one paragraph.`);
    }
    const normalized = {
      id: `${base.id}-g${sectionIndex}`,
      title: sectionTitle,
      minutes: clampInt(section.minutes, 5, 2, 15),
      paragraphs,
      bullets: textList(section.bullets, { maxItems: 8, maxLength: 500 }),
      callout: normalizeCallout(
        section.callout,
        'Try it now',
        `Pause and explain “${sectionTitle}” in your own words before moving on.`,
      ),
    };
    const code = normalizeCode(section.code);
    if (code) normalized.code = code;
    return normalized;
  });

  const providedOutcomes = textList(raw.outcomes, { maxItems: 6, maxLength: 240 });
  const outcomes =
    providedOutcomes.length > 0
      ? providedOutcomes
      : sections.slice(0, 4).map((section) => `Explain ${section.title} in your own words`);

  const estimatedMinutes = sections.reduce((sum, section) => sum + section.minutes, 0);

  return {
    ...base,
    type: 'guide',
    estimatedMinutes,
    outcomes,
    sections,
    progress: { readSectionIds: [] },
  };
}

function normalizeQuizQuestionFields(questionEntry, field) {
  const question = asRecord(questionEntry, field);
  const text = requireText(question.question, `${field}.question`, 600);
  if (!Array.isArray(question.options)) {
    throw new LlmOutputError(`"${field}.options" must be an array.`);
  }
  const options = question.options.map((option) => cleanString(option, 400)).filter(Boolean);
  if (options.length !== 4) {
    throw new LlmOutputError(`"${field}.options" must contain exactly 4 non-empty options.`);
  }
  if (new Set(options.map((option) => option.toLowerCase())).size !== options.length) {
    throw new LlmOutputError(`"${field}.options" must be distinct.`);
  }
  const answerIndex = Number(question.answerIndex);
  if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= options.length) {
    throw new LlmOutputError(`"${field}.answerIndex" must be an integer from 0 to 3.`);
  }
  return {
    question: text,
    options,
    answerIndex,
    explanation: optionalText(
      question.explanation,
      `The correct answer is “${options[answerIndex]}”.`,
      1000,
    ),
  };
}

function normalizeQuiz(base, raw) {
  if (!Array.isArray(raw.questions)) {
    throw new LlmOutputError('"questions" must be an array.');
  }
  if (raw.questions.length < 3) {
    throw new LlmOutputError('"questions" must contain at least 3 questions.');
  }

  const questions = raw.questions.slice(0, 10).map((questionEntry, questionIndex) => ({
    id: `${base.id}-q${questionIndex}`,
    ...normalizeQuizQuestionFields(questionEntry, `questions[${questionIndex}]`),
  }));

  return {
    ...base,
    type: 'quiz',
    estimatedMinutes: Math.max(6, questions.length * 2),
    passScore: 70,
    questions,
    progress: { attempts: 0, bestScore: null, lastScore: null },
  };
}

export function normalizeLlmItem(type, payload, topic, language = 'auto') {
  if (!LEARNING_TYPES.includes(type)) {
    throw new LlmServiceError('Unsupported learning type.', { code: 'invalid_type', status: 400 });
  }
  const raw = asRecord(payload);
  const base = normalizeBase(type, raw, topic, language);

  switch (type) {
    case 'course':
      return normalizeCourse(base, raw);
    case 'roadmap':
      return normalizeRoadmap(base, raw);
    case 'guide':
      return normalizeGuide(base, raw);
    case 'quiz':
      return normalizeQuiz(base, raw);
    default:
      throw new LlmServiceError('Unsupported learning type.', { code: 'invalid_type', status: 400 });
  }
}

/* --------------------------- Progressive outlines -------------------------- */

function normalizeOutlineCourse(base, raw) {
  if (!Array.isArray(raw.modules)) {
    throw new LlmOutputError('"modules" must be an array.');
  }
  if (raw.modules.length < 2) {
    throw new LlmOutputError('"modules" must contain at least 2 modules.');
  }
  const zh = base.language === 'zh';

  const modules = raw.modules.slice(0, 6).map((moduleEntry, moduleIndex) => {
    const module = asRecord(moduleEntry, `modules[${moduleIndex}]`);
    if (!Array.isArray(module.lessons)) {
      throw new LlmOutputError(`"modules[${moduleIndex}].lessons" must be an array.`);
    }
    if (module.lessons.length < 2) {
      throw new LlmOutputError(`"modules[${moduleIndex}].lessons" needs at least 2 lessons.`);
    }
    const title = requireText(module.title, `modules[${moduleIndex}].title`, 140);
    const moduleId = `${base.id}-m${moduleIndex}`;
    const lessons = module.lessons.slice(0, 6).map((lessonEntry, lessonIndex) => {
      const field = `modules[${moduleIndex}].lessons[${lessonIndex}]`;
      const lesson = asRecord(lessonEntry, field);
      const lessonTitle = requireText(lesson.title, `${field}.title`, 160);
      return {
        id: `${moduleId}-l${lessonIndex}`,
        title: lessonTitle,
        summary: optionalText(
          lesson.summary,
          zh ? `学习「${lessonTitle}」的核心要点。` : `Learn the essentials of ${lessonTitle}.`,
          600,
        ),
        minutes: clampInt(lesson.minutes, 25, 10, 90),
        keyPoints: outlineKeyPoints(lesson.keyPoints, `${field}.keyPoints`),
        paragraphs: [],
        practice: '',
        detailLoaded: false,
      };
    });

    return {
      id: moduleId,
      title,
      summary: optionalText(
        module.summary,
        zh ? `本模块围绕「${title}」展开。` : `Lessons grouped around ${title}.`,
        600,
      ),
      lessons,
    };
  });

  const estimatedMinutes = modules.reduce(
    (sum, module) => sum + module.lessons.reduce((inner, lesson) => inner + lesson.minutes, 0),
    0,
  );

  return {
    ...base,
    type: 'course',
    estimatedMinutes,
    modules,
    progress: { completedLessonIds: [] },
  };
}

function normalizeOutlineRoadmap(base, raw) {
  if (!Array.isArray(raw.stages)) {
    throw new LlmOutputError('"stages" must be an array.');
  }
  if (raw.stages.length < 2) {
    throw new LlmOutputError('"stages" must contain at least 2 stages.');
  }
  const zh = base.language === 'zh';

  const stages = [];
  const nodes = [];

  raw.stages.slice(0, 6).forEach((stageEntry, stageIndex) => {
    const stage = asRecord(stageEntry, `stages[${stageIndex}]`);
    if (!Array.isArray(stage.nodes)) {
      throw new LlmOutputError(`"stages[${stageIndex}].nodes" must be an array.`);
    }
    if (stage.nodes.length < 2) {
      throw new LlmOutputError(`"stages[${stageIndex}].nodes" needs at least 2 nodes.`);
    }
    const stageId = `${base.id}-s${stageIndex}`;
    const stageTitle = requireText(stage.title, `stages[${stageIndex}].title`, 140);
    stages.push({
      id: stageId,
      title: stageTitle,
      summary: optionalText(
        stage.summary,
        zh ? `这一阶段围绕「${stageTitle}」展开。` : `Milestones for ${stageTitle}.`,
        600,
      ),
    });

    stage.nodes.slice(0, 6).forEach((nodeEntry, nodeIndex) => {
      const field = `stages[${stageIndex}].nodes[${nodeIndex}]`;
      const node = asRecord(nodeEntry, field);
      const nodeTitle = requireText(node.title, `${field}.title`, 160);
      nodes.push({
        id: `${base.id}-n${stageIndex}-${nodeIndex}`,
        stageId,
        title: nodeTitle,
        summary: optionalText(
          node.summary,
          zh ? `掌握「${nodeTitle}」的关键要点。` : `Learn the essentials of ${nodeTitle}.`,
          600,
        ),
        minutes: clampInt(node.minutes, 45, 15, 180),
        keyPoints: outlineKeyPoints(node.keyPoints, `${field}.keyPoints`, { min: 2, max: 5 }),
        practice: '',
        why: '',
        resources: [],
        detailLoaded: false,
      });
    });
  });

  if (nodes.length < 4) {
    throw new LlmOutputError('The roadmap needs at least 4 milestones.');
  }

  return {
    ...base,
    type: 'roadmap',
    estimatedMinutes: nodes.reduce((sum, node) => sum + node.minutes, 0),
    stages,
    nodes,
    progress: { completedNodeIds: [] },
  };
}

function normalizeOutlineGuide(base, raw) {
  if (!Array.isArray(raw.sections)) {
    throw new LlmOutputError('"sections" must be an array.');
  }
  if (raw.sections.length < 3) {
    throw new LlmOutputError('"sections" must contain at least 3 sections.');
  }
  const zh = base.language === 'zh';

  const sections = raw.sections.slice(0, 10).map((sectionEntry, sectionIndex) => {
    const field = `sections[${sectionIndex}]`;
    const section = asRecord(sectionEntry, field);
    const title = requireText(section.title, `${field}.title`, 160);
    return {
      id: `${base.id}-g${sectionIndex}`,
      title,
      minutes: clampInt(section.minutes, 5, 3, 8),
      summary: optionalText(
        section.summary,
        zh ? `本节将围绕「${title}」展开。` : `This section covers ${title}.`,
        700,
      ),
      keyPoints: outlineKeyPoints(section.keyPoints, `${field}.keyPoints`, { min: 2, max: 5 }),
      paragraphs: [],
      bullets: [],
      detailLoaded: false,
    };
  });

  const providedOutcomes = textList(raw.outcomes, { maxItems: 6, maxLength: 240 });
  const outcomes =
    providedOutcomes.length > 0
      ? providedOutcomes
      : sections
          .slice(0, 4)
          .map((section) =>
            zh ? `能用自己的话解释「${section.title}」` : `Explain ${section.title} in your own words`,
          );

  return {
    ...base,
    type: 'guide',
    estimatedMinutes: sections.reduce((sum, section) => sum + section.minutes, 0),
    outcomes,
    sections,
    progress: { readSectionIds: [] },
  };
}

function normalizeOutlineQuiz(base, raw) {
  const questionCount = clampInt(raw.questionCount, 5, 3, 10);
  return {
    ...base,
    type: 'quiz',
    estimatedMinutes: Math.max(6, questionCount * 2),
    passScore: 70,
    questionCount,
    questions: [],
    progress: { attempts: 0, bestScore: null, lastScore: null },
  };
}

export function normalizeOutlineItem(type, payload, topic, language = 'auto') {
  if (!LEARNING_TYPES.includes(type)) {
    throw new LlmServiceError('Unsupported learning type.', { code: 'invalid_type', status: 400 });
  }
  const raw = asRecord(payload);
  const base = normalizeBase(type, raw, topic, language);

  switch (type) {
    case 'course':
      return normalizeOutlineCourse(base, raw);
    case 'roadmap':
      return normalizeOutlineRoadmap(base, raw);
    case 'guide':
      return normalizeOutlineGuide(base, raw);
    case 'quiz':
      return normalizeOutlineQuiz(base, raw);
    default:
      throw new LlmServiceError('Unsupported learning type.', { code: 'invalid_type', status: 400 });
  }
}

/* --------------------------- On-demand detail chunks ------------------------ */

function unwrapDetailRecord(payload, kind) {
  const raw = asRecord(payload);
  const expected = {
    lesson: ['sections', 'paragraphs', 'practice'],
    node: ['why', 'practice'],
    'guide-section': ['paragraphs', 'bullets', 'callout', 'code'],
    'quiz-question': ['question', 'options', 'answerIndex', 'explanation'],
  }[kind] ?? [];
  if (expected.some((key) => key in raw)) return raw;
  for (const wrapper of ['detail', 'lesson', 'node', 'section', 'guideSection', 'question', 'quizQuestion', 'data', 'result']) {
    const inner = raw[wrapper];
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) return inner;
  }
  return raw;
}

function looseTextList(value, options) {
  if (typeof value === 'string') return textList([value], options);
  return textList(value, options);
}

function looseText(value, field, max = 800) {
  if (Array.isArray(value)) return requireText(value.join(' '), field, max);
  return requireText(value, field, max);
}

function optionalLooseText(...values) {
  for (const value of values) {
    const text = Array.isArray(value)
      ? cleanString(value.filter((entry) => typeof entry === 'string').join(' '), 800)
      : cleanString(value, 800);
    if (text) return text;
  }
  return '';
}

function normalizeLessonSections(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 6).map((entry, index) => {
    const field = `sections[${index}]`;
    const section = asRecord(entry, field);
    const heading = requireText(section.heading ?? section.title, `${field}.heading`, 180);
    const paragraphs = looseTextList(section.paragraphs ?? section.body, {
      maxItems: 6,
      maxLength: 4000,
    });
    if (paragraphs.length === 0) {
      throw new LlmOutputError(`"${field}.paragraphs" needs at least one paragraph.`);
    }
    const bullets = looseTextList(section.bullets ?? section.points, {
      maxItems: 8,
      maxLength: 500,
    });
    const steps = looseTextList(section.steps, { maxItems: 8, maxLength: 500 });
    const keyTerms = Array.isArray(section.keyTerms)
      ? section.keyTerms.slice(0, 6).map((entry, keyTermIndex) => {
          const fieldName = `${field}.keyTerms[${keyTermIndex}]`;
          const termEntry = asRecord(entry, fieldName);
          return {
            term: requireText(termEntry.term, `${fieldName}.term`, 80),
            definition: requireText(termEntry.definition, `${fieldName}.definition`, 500),
          };
        })
      : [];
    const normalized = { heading, paragraphs };
    if (bullets.length > 0) normalized.bullets = bullets;
    if (steps.length > 0) normalized.steps = steps;
    if (keyTerms.length > 0) normalized.keyTerms = keyTerms;
    const table = normalizeLessonTable(section.table);
    if (table) normalized.table = table;
    const quote = normalizeLessonQuote(section.quote);
    if (quote) normalized.quote = quote;
    const figure = normalizeLessonFigure(section.figure ?? section.image);
    if (figure) normalized.figure = figure;
    if (
      section.callout &&
      typeof section.callout === 'object' &&
      !Array.isArray(section.callout) &&
      (section.callout.body || section.callout.title)
    ) {
      normalized.callout = normalizeCallout(section.callout, '', '');
    }
    const code = normalizeCode(section.code);
    if (code) normalized.code = code;
    return normalized;
  });
}

function normalizePracticeTask(value, practice) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const title = optionalLooseText(value.title, value.name);
  const goal = optionalLooseText(value.goal, value.objective, value.description) || practice;
  const steps = looseTextList(value.steps ?? value.instructions, {
    maxItems: 8,
    maxLength: 500,
  });
  if (!goal || steps.length === 0) return null;
  const example = optionalLooseText(value.example, value.starter, value.hint);
  const successCriteria = looseTextList(value.successCriteria ?? value.criteria, {
    maxItems: 6,
    maxLength: 300,
  });
  return {
    title: title || goal.slice(0, 80),
    goal,
    steps,
    ...(example ? { example } : {}),
    ...(successCriteria.length > 0 ? { successCriteria } : {}),
  };
}

export function normalizeDetailChunk(kind, payload, language = 'en') {
  const raw = unwrapDetailRecord(payload, kind);

  if (kind === 'lesson') {
    // Some providers occasionally omit the practice field even when prompted.
    // Accept common aliases, then fall back to a concrete minimal exercise so a
    // single omission does not lose the generated lesson.
    const rawPractice = optionalLooseText(
      raw.practice,
      raw.exercise,
      raw.task,
      raw.assignment,
    );
    const rawTask = raw.practiceTask ?? raw.practice_task ?? raw.task;
    const practiceTask = normalizePracticeTask(rawTask, rawPractice || '');
    const practice =
      rawPractice ||
      practiceTask?.goal ||
      (language === 'zh'
        ? '把本课的核心思路做成一个最小可运行示例，记录输入、输出以及一个边界条件的结果。'
        : 'Turn the main idea of this lesson into a minimal runnable example and record the input, output and result of one edge case.');

    const sections = normalizeLessonSections(raw.sections);
    if (sections.length > 0) {
      return {
        paragraphs: sections.flatMap((section) => section.paragraphs),
        sections,
        practice,
        ...(practiceTask ? { practiceTask } : {}),
      };
    }

    const paragraphs = looseTextList(raw.paragraphs, { maxItems: 8, maxLength: 4000 });
    if (paragraphs.length === 0) {
      throw new LlmOutputError('"sections" or "paragraphs" needs at least one paragraph.');
    }
    return { paragraphs, practice, ...(practiceTask ? { practiceTask } : {}) };
  }

  if (kind === 'node') {
    return {
      why: looseText(raw.why ?? raw.rationale ?? raw.reason, 'why'),
      practice:
        optionalLooseText(raw.practice, raw.exercise, raw.task, raw.assignment) ||
        (language === 'zh'
          ? '把这一步做成一个可验证的小任务，记录你的输入、观察到的结果和下一步修改。'
          : 'Make this milestone a small verifiable task and record the input, the observed result and the next change.'),
      resources: normalizeResources(raw.resources),
    };
  }

  if (kind === 'guide-section') {
    const paragraphs = looseTextList(raw.paragraphs, { maxItems: 8, maxLength: 3200 });
    if (paragraphs.length === 0) {
      throw new LlmOutputError('"paragraphs" needs at least one paragraph.');
    }
    const zh = language === 'zh';
    const detail = {
      paragraphs,
      bullets: looseTextList(raw.bullets, { maxItems: 8, maxLength: 500 }),
      callout: normalizeCallout(
        raw.callout,
        zh ? '现在就试试' : 'Try it now',
        zh
          ? '用自己的话复述本节的核心观点，再继续阅读。'
          : 'Pause and explain the main idea of this section in your own words before moving on.',
      ),
    };
    const code = normalizeCode(raw.code);
    if (code) detail.code = code;
    return detail;
  }

  if (kind === 'quiz-question') {
    return normalizeQuizQuestionFields(raw, 'detail');
  }

  throw new LlmServiceError('Unsupported detail kind.', { code: 'invalid_target', status: 400 });
}

export function normalizeExerciseSet(payload) {
  let raw = asRecord(payload);
  if (!Array.isArray(raw.exercises)) {
    for (const wrapper of ['exerciseSet', 'questionSet', 'data', 'result', 'detail']) {
      const inner = raw[wrapper];
      if (inner && typeof inner === 'object' && !Array.isArray(inner) && Array.isArray(inner.exercises)) {
        raw = inner;
        break;
      }
    }
  }
  if (!Array.isArray(raw.exercises)) {
    throw new LlmOutputError('"exercises" must be an array.');
  }
  if (raw.exercises.length < 2) {
    throw new LlmOutputError('"exercises" must contain at least 2 questions.');
  }
  const exercises = raw.exercises.slice(0, 10).map((entry, index) => ({
    ...normalizeQuizQuestionFields(entry, `exercises[${index}]`),
  }));
  const followUpQuestions = textList(
    raw.followUpQuestions ?? raw.suggestedQuestions ?? raw.followUps,
    { maxItems: 4, maxLength: 260 },
  );
  return { exercises, followUpQuestions };
}

/* ---------------------------------- HTTP ----------------------------------- */

function collectBalancedObjects(text) {
  const objects = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === '{') {
      if (depth === 0) start = index;
      depth += 1;
    } else if (char === '}' && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        objects.push(text.slice(start, index + 1));
        start = -1;
        if (objects.length >= 8) break;
      }
    }
  }
  return objects;
}

export function extractJsonObject(content) {
  if (typeof content !== 'string') {
    throw new LlmOutputError('The model returned no text.');
  }

  const text = content.replace(/^\uFEFF/, '').trim();
  if (!text) throw new LlmOutputError('The model returned an empty response.');

  const candidates = [];
  const trimmedFence = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (trimmedFence) candidates.push(trimmedFence[1].trim());
  // Providers sometimes wrap JSON in a markdown fence with commentary around it.
  for (const match of text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)) {
    const inner = match[1].trim();
    if (inner) candidates.push(inner);
  }
  candidates.push(text);

  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(text.slice(firstBrace, lastBrace + 1));
  }

  // Balanced-brace scanning recovers the object even when trailing prose
  // contains stray braces or the model returns more than one object.
  const baseCandidates = [...candidates];
  for (const candidate of baseCandidates) {
    candidates.push(...collectBalancedObjects(candidate));
  }

  const seen = new Set();
  for (const candidate of candidates) {
    if (!candidate || seen.has(candidate)) continue;
    seen.add(candidate);
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      // Try the next candidate.
    }
  }

  throw new LlmOutputError('The model response was not a valid JSON object.');
}
