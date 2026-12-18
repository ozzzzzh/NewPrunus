import { buildFallbackPack } from '../data/fallback';
import { CURATED_PACKS, matchPack } from '../data/packs';
import { deriveKeyPoints } from '../lib/keyPoints';
import type { LessonSection } from '../types';
import { hasCjk, normalizeText } from '../lib/text';
import { uid } from '../lib/utils';
import type {
  CourseItem,
  CourseLesson,
  CourseModule,
  GuideItem,
  GuideSection,
  LearningItem,
  LearningType,
  Level,
  QuizItem,
  QuizQuestion,
  RoadmapItem,
  RoadmapNode,
  RoadmapStage,
  TopicPack,
} from '../types';

const TITLE_OVERRIDES: Record<string, string> = {
  frontend: 'Frontend Development',
  'front end': 'Frontend Development',
  'web development': 'Frontend Development',
  'web dev': 'Frontend Development',
  react: 'React',
  reactjs: 'React',
  'react js': 'React',
  python: 'Python',
  sql: 'SQL',
  postgresql: 'PostgreSQL',
  postgres: 'PostgreSQL',
  mysql: 'MySQL',
  'system design': 'System Design',
  dsa: 'Data Structures & Algorithms',
  'data structures and algorithms': 'Data Structures & Algorithms',
  'machine learning': 'Machine Learning',
  ml: 'Machine Learning',
  ai: 'AI Fundamentals',
  'artificial intelligence': 'AI Fundamentals',
  devops: 'DevOps',
  docker: 'Docker',
  kubernetes: 'Kubernetes',
  k8s: 'Kubernetes',
  terraform: 'Terraform',
  security: 'Cybersecurity',
  cybersecurity: 'Cybersecurity',
  'cyber security': 'Cybersecurity',
  seo: 'Search Engine Optimization (SEO)',
  aeo: 'Answer Engine Optimization (AEO)',
  geo: 'Generative Engine Optimization (GEO)',
  'search intent': 'Search Intent',
};

const WORD_CASE: Record<string, string> = {
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  postgresql: 'PostgreSQL',
  mysql: 'MySQL',
  sqlite: 'SQLite',
  github: 'GitHub',
  gitlab: 'GitLab',
  graphql: 'GraphQL',
  'next.js': 'Next.js',
  'node.js': 'Node.js',
  html: 'HTML',
  html5: 'HTML5',
  css: 'CSS',
  css3: 'CSS3',
  api: 'API',
  apis: 'APIs',
  rest: 'REST',
  sql: 'SQL',
  seo: 'SEO',
  geo: 'GEO',
  aeo: 'AEO',
  llm: 'LLM',
  llms: 'LLMs',
  rag: 'RAG',
  ai: 'AI',
  ml: 'ML',
  aws: 'AWS',
  gcp: 'GCP',
  ui: 'UI',
  ux: 'UX',
  dsa: 'DSA',
  ci: 'CI',
  cd: 'CD',
  'ci/cd': 'CI/CD',
  json: 'JSON',
  yaml: 'YAML',
  jwt: 'JWT',
  oauth: 'OAuth',
  devops: 'DevOps',
  kubernetes: 'Kubernetes',
  k8s: 'K8s',
  terraform: 'Terraform',
  docker: 'Docker',
  linux: 'Linux',
  git: 'Git',
  'c++': 'C++',
  'c#': 'C#',
  ios: 'iOS',
  figma: 'Figma',
  'node': 'Node',
  excel: 'Excel',
};

const SMALL_WORDS = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'of',
  'for',
  'to',
  'in',
  'on',
  'with',
  'vs',
  'via',
  'from',
  'at',
  'by',
  'as',
]);

function cleanGoal(raw: string): string {
  let text = raw.trim().replace(/\s+/g, ' ');
  text = text.replace(
    /^(please\s+)?(can you\s+)?(help me\s+)?(i\s+(want|would like|'d like)\s+to\s+)?(learn|study|master|understand|explore|teach me)\s+/i,
    '',
  );
  text = text.replace(
    /^(how (do|can) i|how to|what is|what are|what's|introduction to|intro to|guide to|course on|course for|roadmap for|roadmap to|tutorial on|basics of|the basics of)\s+/i,
    '',
  );
  text = text.replace(/^(become|becoming)\s+(a\s+|an\s+)?/i, '');
  text = text.replace(/^(我想学|想学|我要学|学习|如何学习|如何|怎么学|怎么|什么是)\s*/u, '');
  text = text.replace(/[?.!。！？]+$/g, '').trim();
  return text;
}

function smartTitleCase(value: string): string {
  const words = value.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return value;

  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (WORD_CASE[lower]) return WORD_CASE[lower];

      // Keep punctuation around a known word while still expanding acronyms,
      // e.g. "(seo)" becomes "(SEO)" and "SQL," becomes "SQL,".
      const match = word.match(/^([^A-Za-z0-9]*)([A-Za-z0-9][A-Za-z0-9.+#-]*)([^A-Za-z0-9]*)$/);
      if (match) {
        const [, prefix, core, suffix] = match;
        const coreLower = core.toLowerCase();
        let cased: string;
        if (WORD_CASE[coreLower]) cased = WORD_CASE[coreLower];
        else if (SMALL_WORDS.has(coreLower) && index > 0 && index < words.length - 1) cased = coreLower;
        else cased = coreLower.charAt(0).toUpperCase() + coreLower.slice(1);
        return `${prefix}${cased}${suffix}`;
      }

      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

export function deriveTitle(topic: string, pack: TopicPack): string {
  const clean = cleanGoal(topic);
  if (!clean) return pack.title;
  const normalized = normalizeText(clean);

  if (pack.focusTitles) {
    for (const focus of pack.focusTitles) {
      if (focus.keywords.some((keyword) => normalizeText(keyword) === normalized)) {
        return focus.title;
      }
    }
  }

  if (TITLE_OVERRIDES[normalized]) return TITLE_OVERRIDES[normalized];

  if (hasCjk(clean)) {
    return pack.id === 'fallback' ? clean : pack.title;
  }

  if (clean.length > 64) return pack.title;
  return smartTitleCase(clean);
}

/** Clean a free-form goal without needing a matched content pack (used by zh). */
export function deriveFallbackTitle(topic: string): string {
  const clean = cleanGoal(topic);
  if (!clean) return 'Learning Path';
  if (hasCjk(clean) || clean.length > 64) return clean;
  return smartTitleCase(clean);
}

export function chooseLevel(topic: string, pack: TopicPack): Level {
  const lower = topic.toLowerCase();
  if (/(advanced|expert|deep dive|mastery|进阶|高级|深入|专家)/i.test(lower)) return 'Advanced';
  if (
    /(beginner|basics|what is|what are|intro|introduction|from scratch|zero|入门|零基础|基础|什么是)/i.test(
      lower,
    )
  ) {
    return 'Beginner';
  }
  return pack.level;
}

const LOCAL_DEEP_HEADINGS = ['Core idea', 'How it works', 'In practice', 'Going deeper'];

function localLessonSections(paragraphs: string[], authored: boolean): LessonSection[] {
  if (!authored) {
    return [
      { heading: 'Lesson overview', paragraphs: [paragraphs[0]] },
      { heading: 'Where this fits', paragraphs: [paragraphs[1] ?? ''] },
    ];
  }
  return paragraphs.map((paragraph, index) => ({
    heading: LOCAL_DEEP_HEADINGS[index] ?? `Part ${index + 1}`,
    paragraphs: [paragraph],
  }));
}

function buildCourse(
  id: string,
  pack: TopicPack,
  title: string,
  level: Level,
  now: string,
  rawTopic: string,
): CourseItem {
  let globalLessonIndex = 0;

  const modules: CourseModule[] = pack.stages.map((stage, stageIndex) => {
    const moduleId = `${id}-m${stageIndex}`;
    const lessons: CourseLesson[] = stage.concepts.map((concept, conceptIndex) => {
      const lessonIndex = globalLessonIndex;
      globalLessonIndex += 1;
      const minutes = 25 + ((lessonIndex * 7 + stageIndex * 3) % 12);
      const authoredParagraphs = Boolean(concept.paragraphs && concept.paragraphs.length > 0);
      const paragraphs = authoredParagraphs
        ? concept.paragraphs ?? []
        : [concept.summary, stage.summary];
      return {
        id: `${moduleId}-l${conceptIndex}`,
        title: concept.title,
        summary: concept.summary,
        minutes,
        keyPoints:
          concept.keyPoints ??
          deriveKeyPoints(concept.paragraphs, [concept.summary, stage.summary]),
        paragraphs,
        sections: localLessonSections(paragraphs, authoredParagraphs),
        practice: concept.practice,
      };
    });

    return {
      id: moduleId,
      title: stage.title,
      summary: stage.summary,
      lessons,
    };
  });

  const lessonCount = modules.reduce((sum, module) => sum + module.lessons.length, 0);
  const estimatedMinutes = modules.reduce(
    (sum, module) => sum + module.lessons.reduce((inner, lesson) => inner + lesson.minutes, 0),
    0,
  );

  return {
    id,
    type: 'course',
    topic: rawTopic,
    title,
    description: `A practical ${level.toLowerCase()} course that turns “${title}” into ${lessonCount} focused lessons across ${modules.length} modules, each with a small practice task.`,
    level,
    estimatedMinutes,
    tags: pack.tags.slice(0, 4),
    packId: pack.id,
    category: pack.category,
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    modules,
    progress: { completedLessonIds: [] },
  };
}

function buildRoadmap(
  id: string,
  pack: TopicPack,
  title: string,
  level: Level,
  now: string,
  rawTopic: string,
): RoadmapItem {
  const stages: RoadmapStage[] = pack.stages.map((stage, stageIndex) => ({
    id: `${id}-s${stageIndex}`,
    title: stage.title,
    summary: stage.summary,
  }));

  const nodes: RoadmapNode[] = pack.stages.flatMap((stage, stageIndex) => {
    const stageId = `${id}-s${stageIndex}`;
    return stage.concepts.map((concept, conceptIndex) => ({
      id: `${id}-n${stageIndex}-${conceptIndex}`,
      stageId,
      title: concept.title,
      summary: concept.summary,
      minutes: 40 + ((stageIndex * 7 + conceptIndex * 11) % 16),
      keyPoints:
        concept.keyPoints ??
        deriveKeyPoints(concept.paragraphs, [concept.summary, stage.summary]),
      practice: concept.practice,
      why:
        concept.why ??
        (conceptIndex === 0
          ? `Start here: ${stage.summary}`
          : concept.summary),
      resources: concept.resources ?? pack.resources,
    }));
  });

  const estimatedMinutes = nodes.reduce((sum, node) => sum + node.minutes, 0);

  return {
    id,
    type: 'roadmap',
    topic: rawTopic,
    title,
    description: `A visual ${level.toLowerCase()} roadmap for “${title}”: ${stages.length} stages and ${nodes.length} milestones, from first principles to a finished project.`,
    level,
    estimatedMinutes,
    tags: pack.tags.slice(0, 4),
    packId: pack.id,
    category: pack.category,
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    stages,
    nodes,
    progress: { completedNodeIds: [] },
  };
}

function buildGuide(
  id: string,
  pack: TopicPack,
  title: string,
  level: Level,
  now: string,
  rawTopic: string,
): GuideItem {
  const sections: GuideSection[] = [];

  sections.push({
    id: `${id}-g0`,
    title: 'The big picture',
    minutes: 4,
    paragraphs: [
      pack.description,
      `This guide turns ${title} into ${pack.stages.length} stages, from “${pack.stages[0].title}” to “${pack.stages[pack.stages.length - 1].title}”. Read it once for the map, then return to each stage when you are ready to practice it.`,
    ],
    bullets: pack.stages.map(
      (stage, index) => `Stage ${index + 1} — ${stage.title}: ${stage.summary}`,
    ),
    callout: {
      tone: 'insight',
      title: 'First win',
      body: pack.stages[0].concepts[0].practice,
    },
  });

  pack.stages.forEach((stage, stageIndex) => {
    sections.push({
      id: `${id}-g${sections.length}`,
      title: `${stageIndex + 1}. ${stage.title}`,
      minutes: 5 + (stageIndex % 2),
      keyPoints: stage.concepts
        .map((concept) => concept.keyPoints?.[0] ?? concept.summary)
        .slice(0, 4),
      paragraphs: [
        stage.summary,
        stage.concepts.map((concept) => concept.summary).join(' '),
      ],
      bullets: stage.concepts.map(
        (concept) => `${concept.title}: ${concept.practice}`,
      ),
      callout: {
        tone: stageIndex % 2 === 0 ? 'tip' : 'insight',
        title: `Try it now: ${stage.concepts[0].title}`,
        body: stage.concepts[0].practice,
      },
      code: stage.code ?? pack.snippets?.[stageIndex],
    });
  });

  sections.push({
    id: `${id}-g${sections.length}`,
    title: 'Your practice checklist',
    minutes: 4,
    paragraphs: [
      'Use these checkpoints to turn the stages into working skill. Finish each task before moving on, and keep the artifact in a small portfolio.',
      pack.stages.map((stage, index) => `Stage ${index + 1} — ${stage.title}: ${stage.concepts[0].practice}`).join(' '),
    ],
    bullets: pack.resources.map((resource) => `${resource.label}: ${resource.url}`),
    callout: {
      tone: 'warning',
      title: 'The most common trap',
      body: `Skipping the practice task feels faster than doing it. For ${title}, finish the exercise for each stage before collecting another resource.`,
    },
  });

  const outcomes = [
    `Explain the core ideas behind ${title} in your own words`,
    `Apply ${title} to everyday situations with confidence`,
    `Finish a small, real practice project without following a recipe`,
    ...pack.stages.slice(0, 2).map((stage) => `Move through “${stage.title}” with confidence`),
  ];

  const estimatedMinutes = sections.reduce((sum, section) => sum + section.minutes, 0);

  return {
    id,
    type: 'guide',
    topic: rawTopic,
    title,
    description: `A concise ${level.toLowerCase()} field guide to “${title}”: the mental models, stage-by-stage workflows and pitfalls that matter most.`,
    level,
    estimatedMinutes,
    tags: pack.tags.slice(0, 4),
    packId: pack.id,
    category: pack.category,
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    outcomes,
    sections,
    progress: { readSectionIds: [] },
  };
}

function buildQuiz(
  id: string,
  pack: TopicPack,
  title: string,
  level: Level,
  now: string,
  rawTopic: string,
): QuizItem {
  const questions: QuizQuestion[] = pack.quiz.map((entry, index) => ({
    id: `${id}-q${index}`,
    question: entry.question,
    options: entry.options,
    answerIndex: entry.answer,
    explanation: entry.explanation,
  }));

  return {
    id,
    type: 'quiz',
    topic: rawTopic,
    title,
    description: `A ${questions.length}-question check-in on “${title}”. Get instant explanations, see your score and retake it whenever you want.`,
    level,
    estimatedMinutes: Math.max(6, questions.length * 2),
    tags: pack.tags.slice(0, 4),
    packId: pack.id,
    category: pack.category,
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    passScore: 70,
    questions,
    progress: { attempts: 0, bestScore: null, lastScore: null },
  };
}

/**
 * Generate a fully structured learning item locally from a free-form goal.
 * Curated topic packs are used when the goal matches; every other goal gets a
 * practice-first general outline, so arbitrary inputs still produce a path.
 */
export function generateLearningItem(topic: string, type: LearningType): LearningItem {
  const raw = topic.trim().replace(/\s+/g, ' ');
  if (!raw) {
    throw new Error('Enter a topic to generate.');
  }
  if (raw.length > 140) {
    throw new Error('Keep the topic under 140 characters.');
  }

  const matched = matchPack(raw);
  const pack = matched ?? buildFallbackPack(raw);
  const title = deriveTitle(raw, pack);
  const level = chooseLevel(raw, pack);
  const id = uid(type === 'course' ? 'course' : type);
  const now = new Date().toISOString();

  switch (type) {
    case 'course':
      return buildCourse(id, pack, title, level, now, raw);
    case 'roadmap':
      return buildRoadmap(id, pack, title, level, now, raw);
    case 'guide':
      return buildGuide(id, pack, title, level, now, raw);
    case 'quiz':
      return buildQuiz(id, pack, title, level, now, raw);
  }
}

export function getExplorePacks(): TopicPack[] {
  return CURATED_PACKS;
}
