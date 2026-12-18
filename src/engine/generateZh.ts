import {
  buildChinesePack,
  buildChineseQuiz,
  chineseTagsFor,
  pickZhArchetype,
  type ZhPackStage,
} from '../data/fallbackZh';
import { matchPack } from '../data/packs';
import { PACK_TITLE_ZH, PACK_ZH_META } from '../data/packs/zhMeta';
import { getZhCuratedPack } from '../data/zhPacks';
import { deriveKeyPoints } from '../lib/keyPoints';
import { uid } from '../lib/utils';
import type {
  Category,
  CourseItem,
  GuideItem,
  LearningItem,
  LearningType,
  LessonSection,
  Level,
  PackQuizQuestion,
  PackSnippet,
  QuizItem,
  Resource,
  RoadmapItem,
} from '../types';
import { deriveFallbackTitle } from './generate';

function levelWord(level: Level): string {
  if (level === 'Advanced') return '高级';
  if (level === 'Intermediate') return '进阶';
  return '入门';
}

function chooseChineseLevel(topic: string, fallback: Level): Level {
  if (/(advanced|expert|进阶|高级|深入|专家)/i.test(topic)) return 'Advanced';
  if (/(beginner|basics|from scratch|入门|零基础|基础|初级|新手)/i.test(topic)) return 'Beginner';
  return fallback;
}

const LOCAL_DEEP_HEADINGS_ZH = ['核心概念', '工作原理', '实践要点', '补充细节'];

function localLessonSections(paragraphs: string[], authored: boolean): LessonSection[] {
  if (!authored) {
    return [
      { heading: '本课概览', paragraphs: [paragraphs[0]] },
      { heading: '在阶段中的位置', paragraphs: [paragraphs[1] ?? ''] },
    ];
  }
  return paragraphs.map((paragraph, index) => ({
    heading: LOCAL_DEEP_HEADINGS_ZH[index] ?? `补充说明 ${index + 1}`,
    paragraphs: [paragraph],
  }));
}

function buildCourse(
  id: string,
  title: string,
  rawTopic: string,
  level: Level,
  stages: ZhPackStage[],
  tags: string[],
  category: Category,
  packId: string,
  now: string,
  descriptionOverride?: string,
): CourseItem {
  let globalLessonIndex = 0;
  const modules = stages.map((stage, stageIndex) => {
    const moduleId = `${id}-m${stageIndex}`;
    const lessons = stage.concepts.map((concept, conceptIndex) => {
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
    description:
      descriptionOverride ??
      `一门注重实践的${levelWord(level)}课程，把「${title}」拆成 ${modules.length} 个模块、${lessonCount} 节课，每节课都配有一个小练习。`,
    level,
    estimatedMinutes,
    tags,
    packId,
    category,
    language: 'zh',
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    modules,
    progress: { completedLessonIds: [] },
  };
}

function buildRoadmap(
  id: string,
  title: string,
  rawTopic: string,
  level: Level,
  stages: ZhPackStage[],
  tags: string[],
  category: Category,
  packId: string,
  now: string,
  descriptionOverride?: string,
  packResources?: Resource[],
): RoadmapItem {
  const roadmapStages = stages.map((stage, stageIndex) => ({
    id: `${id}-s${stageIndex}`,
    title: stage.title,
    summary: stage.summary,
  }));

  const nodes = stages.flatMap((stage, stageIndex) => {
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
          ? `先打基础：${stage.summary}`
          : concept.summary),
      resources: concept.resources ?? packResources ?? [],
    }));
  });

  return {
    id,
    type: 'roadmap',
    topic: rawTopic,
    title,
    description:
      descriptionOverride ??
      `一张面向「${title}」的${levelWord(level)}学习路线图：${roadmapStages.length} 个阶段、${nodes.length} 个里程碑，从建立认知到完成一个真实项目。`,
    level,
    estimatedMinutes: nodes.reduce((sum, node) => sum + node.minutes, 0),
    tags,
    packId,
    category,
    language: 'zh',
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    stages: roadmapStages,
    nodes,
    progress: { completedNodeIds: [] },
  };
}

function buildGuide(
  id: string,
  title: string,
  rawTopic: string,
  level: Level,
  stages: ZhPackStage[],
  tags: string[],
  category: Category,
  packId: string,
  now: string,
  descriptionOverride?: string,
  packResources?: Resource[],
  snippets?: Record<number, PackSnippet>,
): GuideItem {
  const sections: GuideItem['sections'] = [
    {
      id: `${id}-g0`,
      title: '全局图景',
      minutes: 4,
      paragraphs: [
        descriptionOverride ??
          `这份指南把「${title}」整理成 ${stages.length} 个阶段：从「${stages[0].title}」到「${stages[stages.length - 1].title}」。`,
        `先通读一遍建立地图，再按阶段动手实践。每个阶段都给出具体知识、常见错误和可交付的练习，而不是只有学习建议。`,
      ],
      bullets: stages.map(
        (stage, index) => `第 ${index + 1} 阶段 · ${stage.title}：${stage.summary}`,
      ),
      callout: {
        tone: 'insight',
        title: `第一个练习：${stages[0].concepts[0].title}`,
        body: stages[0].concepts[0].practice,
      },
    },
  ];

  stages.forEach((stage, stageIndex) => {
    const actionConcept = stage.concepts[1] ?? stage.concepts[0];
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
      bullets: stage.concepts.map((concept) => `${concept.title}：${concept.practice}`),
      callout: {
        tone: stageIndex % 2 === 0 ? 'tip' : 'insight',
        title: actionConcept.why ? `为什么重要：${actionConcept.title}` : `动手试试：${actionConcept.title}`,
        body: actionConcept.why ?? actionConcept.practice,
      },
      code: stage.code ?? snippets?.[stageIndex],
    });
  });

  sections.push({
    id: `${id}-g${sections.length}`,
    title: '你的练习计划',
    minutes: 4,
    paragraphs: [
      '把下面每个具体练习当作检查点：做完再进入下一阶段，并把产物保存在一个小作品集里。',
      stages
        .map(
          (stage, index) =>
            `阶段 ${index + 1} · ${stage.title}：${stage.concepts[0].practice}`,
        )
        .join(' '),
    ],
    bullets:
      packResources && packResources.length > 0
        ? packResources.map((resource) => `${resource.label}：${resource.url}`)
        : stages.map(
            (stage, index) => `阶段 ${index + 1} · ${stage.title}：${stage.concepts[0].practice}`,
          ),
    callout: {
      tone: 'warning',
      title: '最常见的陷阱',
      body: `跳过练习会让人误以为学会了「${title}」。每完成一个阶段，先交出可验证的产物，再收藏下一条资料。`,
    },
  });

  const outcomes = [
    `能用自己的话解释「${title}」的核心概念`,
    `面对常见情境时，能选择合适的做法`,
    '能独立完成一个小而真实的实践项目',
    ...stages.slice(0, 2).map((stage) => `能自信地走过「${stage.title}」阶段`),
  ];

  return {
    id,
    type: 'guide',
    topic: rawTopic,
    title,
    description:
      descriptionOverride ??
      `一份精炼的${levelWord(level)}实践指南，帮你掌握「${title}」的关键模型、分阶段方法与常见陷阱。`,
    level,
    estimatedMinutes: sections.reduce((sum, section) => sum + section.minutes, 0),
    tags,
    packId,
    category,
    language: 'zh',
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
  title: string,
  rawTopic: string,
  level: Level,
  stages: ZhPackStage[],
  tags: string[],
  category: Category,
  packId: string,
  now: string,
  packQuiz?: PackQuizQuestion[],
  descriptionOverride?: string,
): QuizItem {
  const questions = (packQuiz ?? buildChineseQuiz(title, stages)).map((entry, index) => ({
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
    description:
      descriptionOverride ??
      `用 ${questions.length} 道题检验你对「${title}」的理解。提交后立即查看得分、正确答案与逐题解析，随时可以重做。`,
    level,
    estimatedMinutes: Math.max(6, questions.length * 2),
    tags,
    packId,
    category,
    language: 'zh',
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    passScore: 70,
    questions,
    progress: { attempts: 0, bestScore: null, lastScore: null },
  };
}

/** Local Chinese generator: a full outline in Simplified Chinese without an API key. */
export function generateChineseLearningItem(
  topic: string,
  type: LearningType,
  options?: { id?: string },
): LearningItem {
  const raw = topic.trim().replace(/\s+/g, ' ');
  if (!raw) throw new Error('请输入想学习的主题。');
  if (raw.length > 140) throw new Error('主题请控制在 140 个字符以内。');

  const matched = matchPack(raw);
  const curated = matched ? getZhCuratedPack(matched.id) : undefined;
  const title =
    curated?.title ??
    (matched ? (PACK_TITLE_ZH[matched.id] ?? matched.title) : deriveFallbackTitle(raw));
  const archetype = pickZhArchetype(raw, matched?.id);
  const stages = curated?.stages ?? buildChinesePack(title, archetype);
  const level = chooseChineseLevel(raw, curated?.level ?? matched?.level ?? 'Beginner');
  const category: Category =
    curated?.category ??
    matched?.category ??
    (archetype === 'business' ? 'Search & Growth' : archetype === 'tech' ? 'Development' : 'General');
  const tags = curated?.tags ?? (matched ? PACK_ZH_META[matched.id]?.tags : undefined) ?? chineseTagsFor(archetype);
  const packId = matched?.id ?? 'fallback';
  const id = options?.id ?? uid(type === 'course' ? 'course' : type);
  const now = new Date().toISOString();

  switch (type) {
    case 'course':
      return buildCourse(
        id,
        title,
        raw,
        level,
        stages,
        tags,
        category,
        packId,
        now,
        curated?.description,
      );
    case 'roadmap':
      return buildRoadmap(
        id,
        title,
        raw,
        level,
        stages,
        tags,
        category,
        packId,
        now,
        curated?.description,
        curated?.resources,
      );
    case 'guide':
      return buildGuide(
        id,
        title,
        raw,
        level,
        stages,
        tags,
        category,
        packId,
        now,
        curated?.description,
        curated?.resources,
        curated?.snippets,
      );
    case 'quiz':
      return buildQuiz(
        id,
        title,
        raw,
        level,
        stages,
        tags,
        category,
        packId,
        now,
        curated?.quiz,
      );
  }
}
