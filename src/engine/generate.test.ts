import { describe, expect, it } from 'vitest';
import { CURATED_PACKS, getPackById, matchPack } from '../data/packs';
import type { CourseItem, GuideItem, LearningType, QuizItem, RoadmapItem } from '../types';
import { chooseLevel, deriveTitle, generateLearningItem } from './generate';
import { generateChineseLearningItem } from './generateZh';

const TYPES: LearningType[] = ['course', 'roadmap', 'guide', 'quiz'];

describe('topic matching', () => {
  it('matches curated topics, aliases and Chinese names', () => {
    expect(matchPack('What is GEO')?.id).toBe('search');
    expect(matchPack('What is AEO')?.id).toBe('search');
    expect(matchPack('Search Intent')?.id).toBe('search');
    expect(matchPack('PostgreSQL performance tuning')?.id).toBe('sql');
    expect(matchPack('Learn React')?.id).toBe('react');
    expect(matchPack('机器学习')?.id).toBe('ml');
    expect(matchPack('前端开发')?.id).toBe('frontend');
    expect(matchPack('ESP32 固件开发')?.id).toBe('esp32');
    expect(matchPack('ESP-IDF firmware')?.id).toBe('esp32');
    expect(matchPack('system design interview prep')?.id).toBe('system-design');
    expect(matchPack('Explain how to train a golden retriever')).toBeNull();
  });

  it('does not confuse short keywords with substrings of unrelated words', () => {
    expect(matchPack('train your memory')).toBeNull();
    expect(matchPack('geography quiz')).toBeNull();
    expect(matchPack('marvel trivia')).toBeNull();
  });

  it('keeps every curated pack internally consistent', () => {
    expect(CURATED_PACKS).toHaveLength(11);
    for (const pack of CURATED_PACKS) {
      expect(pack.stages.length).toBeGreaterThanOrEqual(4);
      for (const stage of pack.stages) {
        expect(stage.concepts).toHaveLength(3);
        for (const concept of stage.concepts) {
          expect(concept.title.length).toBeGreaterThan(2);
          expect(concept.summary.length).toBeGreaterThan(20);
          expect(concept.practice.length).toBeGreaterThan(20);
        }
      }

      expect(pack.quiz).toHaveLength(5);
      for (const question of pack.quiz) {
        expect(question.options).toHaveLength(4);
        expect(question.answer).toBeGreaterThanOrEqual(0);
        expect(question.answer).toBeLessThan(4);
        expect(question.explanation.length).toBeGreaterThan(30);
        expect(new Set(question.options).size).toBe(4);
      }

      if (pack.snippets) {
        for (const key of Object.keys(pack.snippets)) {
          expect(Number(key)).toBeGreaterThanOrEqual(0);
          expect(Number(key)).toBeLessThan(pack.stages.length);
        }
      }
    }
  });
});

describe('title and level inference', () => {
  it('derives clean titles for specific goals', () => {
    const search = getPackById('search')!;
    const sql = getPackById('sql')!;
    const react = getPackById('react')!;

    expect(deriveTitle('What is GEO', search)).toBe('Generative Engine Optimization (GEO)');
    expect(deriveTitle('What is AEO', search)).toBe('Answer Engine Optimization (AEO)');
    expect(deriveTitle('PostgreSQL performance tuning', sql)).toBe('PostgreSQL Performance Tuning');
    expect(deriveTitle('Learn React', react)).toBe('React');
    expect(deriveTitle('Search Engine Optimization (SEO)', search)).toBe(
      'Search Engine Optimization (SEO)',
    );
  });

  it('uses the curated title for Chinese goals that match and keeps unknown Chinese goals intact', () => {
    const ml = getPackById('ml')!;
    expect(deriveTitle('机器学习', ml)).toBe('Machine Learning & AI');

    const fallback = generateLearningItem('学习水下编织篮子', 'course');
    expect(fallback.packId).toBe('fallback');
    expect(fallback.title).toBe('水下编织篮子');
  });

  it('respects explicit difficulty hints', () => {
    const react = getPackById('react')!;
    expect(chooseLevel('Advanced React patterns', react)).toBe('Advanced');
    expect(chooseLevel('React for beginners', react)).toBe('Beginner');
    expect(chooseLevel('React', react)).toBe(react.level);
  });
});

describe('generation for every format', () => {
  it('builds a complete course with usable lessons', () => {
    const item = generateLearningItem('PostgreSQL performance tuning', 'course') as CourseItem;
    expect(item.type).toBe('course');
    expect(item.title).toBe('PostgreSQL Performance Tuning');
    expect(item.packId).toBe('sql');
    expect(item.modules.length).toBeGreaterThanOrEqual(4);
    expect(item.modules).toHaveLength(4);
    expect(item.modules.reduce((sum, module) => sum + module.lessons.length, 0)).toBe(
      item.modules.length * 3,
    );
    const ids = new Set<string>();
    let minutes = 0;
    for (const module of item.modules) {
      for (const lesson of module.lessons) {
        ids.add(lesson.id);
        expect(lesson.title.length).toBeGreaterThan(2);
        expect(lesson.practice.length).toBeGreaterThan(20);
        expect(lesson.paragraphs.length).toBeGreaterThanOrEqual(2);
        expect(lesson.paragraphs.join(' ')).not.toBe(lesson.summary);
        expect(lesson.minutes).toBeGreaterThan(0);
        minutes += lesson.minutes;
      }
    }
    expect(ids.size).toBe(item.modules.length * 3);
    expect(item.estimatedMinutes).toBe(minutes);
    expect(item.progress).toEqual({ completedLessonIds: [] });
  });

  it('builds a roadmap whose nodes all reference real stages', () => {
    const item = generateLearningItem('Frontend Development', 'roadmap') as RoadmapItem;
    expect(item.type).toBe('roadmap');
    expect(item.packId).toBe('frontend');
    const stageIds = new Set(item.stages.map((stage) => stage.id));
    expect(item.stages.length).toBeGreaterThanOrEqual(4);
    expect(item.nodes.length).toBe(item.stages.length * 3);
    for (const node of item.nodes) {
      expect(stageIds.has(node.stageId)).toBe(true);
      expect(node.why.length).toBeGreaterThan(20);
      expect(node.practice.length).toBeGreaterThan(20);
      expect(node.minutes).toBeGreaterThan(0);
    }
    expect(item.estimatedMinutes).toBe(item.nodes.reduce((sum, node) => sum + node.minutes, 0));
    expect(item.progress.completedNodeIds).toEqual([]);
  });

  it('builds a guide with overview, stage sections, code and a practice plan', () => {
    const item = generateLearningItem('What is GEO', 'guide') as GuideItem;
    expect(item.type).toBe('guide');
    expect(item.title).toBe('Generative Engine Optimization (GEO)');
    expect(item.sections.length).toBeGreaterThanOrEqual(6);
    expect(item.outcomes.length).toBeGreaterThanOrEqual(4);
    expect(item.sections.some((section) => section.code)).toBe(true);
    for (const section of item.sections) {
      expect(section.paragraphs.length).toBeGreaterThanOrEqual(2);
      expect(section.callout?.title.length ?? 0).toBeGreaterThan(2);
      expect(section.minutes).toBeGreaterThan(0);
    }
    expect(item.estimatedMinutes).toBe(item.sections.reduce((sum, section) => sum + section.minutes, 0));
    expect(item.progress).toEqual({ readSectionIds: [] });
  });

  it('builds a quiz with valid answers and empty progress', () => {
    const item = generateLearningItem('Python', 'quiz') as QuizItem;
    expect(item.type).toBe('quiz');
    expect(item.packId).toBe('python');
    expect(item.questions).toHaveLength(5);
    expect(item.passScore).toBe(70);
    for (const question of item.questions) {
      expect(question.options).toHaveLength(4);
      expect(question.answerIndex).toBeGreaterThanOrEqual(0);
      expect(question.answerIndex).toBeLessThan(4);
      expect(question.explanation.length).toBeGreaterThan(30);
    }
    expect(item.progress).toEqual({ attempts: 0, bestScore: null, lastScore: null });
  });
});

describe('arbitrary goals through the fallback engine', () => {
  const goal = 'Underwater basket weaving';

  it('produces every format with a complete outline', () => {
    const course = generateLearningItem(goal, 'course') as CourseItem;
    expect(course.packId).toBe('fallback');
    expect(course.title).toBe('Underwater Basket Weaving');
    expect(course.modules).toHaveLength(4);
    expect(course.modules.flatMap((module) => module.lessons)).toHaveLength(12);

    const roadmap = generateLearningItem(goal, 'roadmap') as RoadmapItem;
    expect(roadmap.stages).toHaveLength(4);
    expect(roadmap.nodes).toHaveLength(12);

    const guide = generateLearningItem(goal, 'guide') as GuideItem;
    expect(guide.sections).toHaveLength(6);
    expect(guide.sections[1].paragraphs.join(' ').toLowerCase()).toContain(goal.toLowerCase());

    const quiz = generateLearningItem(goal, 'quiz') as QuizItem;
    expect(quiz.questions).toHaveLength(5);
    expect(quiz.questions.some((question) => question.question.includes(goal))).toBe(true);
  });

  it('switches fallback archetypes for language, creative and business goals', () => {
    const spanish = generateLearningItem('Spanish', 'roadmap') as RoadmapItem;
    expect(spanish.stages[0].title).toBe('Sounds, script & first phrases');

    const guitar = generateLearningItem('Guitar', 'roadmap') as RoadmapItem;
    expect(guitar.stages[0].title).toBe('See like a maker');

    const marketing = generateLearningItem('Digital marketing', 'roadmap') as RoadmapItem;
    expect(marketing.stages[0].title).toBe('Understand the landscape');
  });

  it('rejects empty goals and caps very long goals', () => {
    expect(() => generateLearningItem('   ', 'course')).toThrow();
    expect(() => generateLearningItem('x'.repeat(141), 'course')).toThrow();
  });

  it('generates valid unique ids for every format and curated pack', () => {
    for (const pack of CURATED_PACKS) {
      for (const type of TYPES) {
        const item = generateLearningItem(pack.title, type);
        expect(item.id.startsWith(type === 'course' ? 'course-' : `${type}-`)).toBe(true);
        expect(item.title.length).toBeGreaterThan(0);
        const ids = new Set<string>();
        if (item.type === 'course') {
          item.modules.forEach((module) => {
            ids.add(module.id);
            module.lessons.forEach((lesson) => ids.add(lesson.id));
          });
        } else if (item.type === 'roadmap') {
          item.stages.forEach((stage) => ids.add(stage.id));
          item.nodes.forEach((node) => ids.add(node.id));
        } else if (item.type === 'guide') {
          item.sections.forEach((section) => ids.add(section.id));
        } else {
          item.questions.forEach((question) => ids.add(question.id));
        }
        const expectedIds =
          item.type === 'course'
            ? item.modules.length + item.modules.reduce((sum, module) => sum + module.lessons.length, 0)
            : item.type === 'roadmap'
              ? item.stages.length + item.nodes.length
              : item.type === 'guide'
                ? item.sections.length
                : item.questions.length;
        expect(ids.size).toBe(expectedIds);
      }
    }
  });
});

describe('Chinese local engine', () => {
  const hasChinese = (value: string) => /[\u4e00-\u9fff]/.test(value);

  it('builds a complete Chinese course for an arbitrary goal', () => {
    const item = generateChineseLearningItem('Rust 所有权', 'course') as CourseItem;
    expect(item.title).toBe('Rust 所有权');
    expect(item.language).toBe('zh');
    expect(item.packId).toBe('fallback');
    expect(item.modules).toHaveLength(4);
    const lessons = item.modules.flatMap((module) => module.lessons);
    expect(lessons).toHaveLength(12);
    expect(hasChinese(item.description)).toBe(true);
    for (const lesson of lessons) {
      expect(hasChinese(lesson.title)).toBe(true);
      expect(hasChinese(lesson.summary)).toBe(true);
      expect(hasChinese(lesson.practice)).toBe(true);
      expect(lesson.paragraphs.length).toBeGreaterThanOrEqual(2);
      expect(hasChinese(lesson.paragraphs.join(''))).toBe(true);
      expect(lesson.minutes).toBeGreaterThan(0);
    }
    expect(item.progress).toEqual({ completedLessonIds: [] });
  });

  it('maps curated topics to Chinese titles and builds every format in Chinese', () => {
    for (const type of TYPES) {
      const item = generateChineseLearningItem('机器学习', type);
      expect(item.title).toBe('机器学习与 AI');
      expect(item.language).toBe('zh');
      expect(item.packId).toBe('ml');
      expect(item.category).toBe('Data & AI');
      expect(hasChinese(item.description)).toBe(true);
      if (item.type === 'course') {
        expect(item.modules).toHaveLength(4);
        expect(item.modules.length).toBeGreaterThan(0);
      } else if (item.type === 'roadmap') {
        expect(item.stages).toHaveLength(4);
        expect(item.nodes).toHaveLength(12);
        expect(item.nodes.every((node) => hasChinese(node.why) && hasChinese(node.practice))).toBe(true);
      } else if (item.type === 'guide') {
        expect(item.sections.length).toBe(6);
        expect(item.sections.every((section) => hasChinese(section.paragraphs.join('')))).toBe(true);
        expect(item.outcomes.every((outcome) => hasChinese(outcome))).toBe(true);
      } else {
        expect(item.questions).toHaveLength(5);
        expect(item.questions.every((question) => hasChinese(question.question) && hasChinese(question.explanation))).toBe(true);
      }
    }
  });

  it('serves an authored ESP32 path with real technical content', () => {
    const course = generateChineseLearningItem('ESP32 固件开发', 'course') as CourseItem;
    expect(course.packId).toBe('esp32');
    expect(course.title).toBe('ESP32 固件开发');
    expect(course.language).toBe('zh');
    expect(course.description).toContain('ESP-IDF');
    expect(course.description).toContain('OTA');
    const lessons = course.modules.flatMap((module) => module.lessons);
    expect(lessons).toHaveLength(12);
    expect(lessons.some((lesson) => lesson.title === 'GPIO 输入输出与中断')).toBe(true);
    expect(lessons.some((lesson) => lesson.title === '画出领域地图')).toBe(false);
    expect(lessons[0].paragraphs.join(' ')).toContain('GPIO 6–11');
    expect(lessons[0].paragraphs.join(' ')).toContain('GPIO 34–39');
    expect(lessons[4].paragraphs.join(' ')).toContain('NACK');
    expect(lessons.some((lesson) => lesson.paragraphs.join(' ').includes('做练习时先不要照着教程'))).toBe(false);

    const roadmap = generateChineseLearningItem('ESP32 固件开发', 'roadmap') as RoadmapItem;
    expect(roadmap.packId).toBe('esp32');
    expect(roadmap.nodes).toHaveLength(12);
    expect(roadmap.nodes[0].resources.length).toBeGreaterThan(0);
    expect(roadmap.nodes[0].why).toContain('Flash');

    const guide = generateChineseLearningItem('ESP32 固件开发', 'guide') as GuideItem;
    expect(guide.packId).toBe('esp32');
    expect(guide.sections.some((section) => section.code)).toBe(true);
    expect(guide.sections[0].callout?.body).toContain('esptool.py');

    const quiz = generateChineseLearningItem('ESP32 固件开发', 'quiz') as QuizItem;
    expect(quiz.packId).toBe('esp32');
    expect(quiz.questions).toHaveLength(5);
    expect(quiz.questions[0].options).toContain('GPIO 34–39');
    expect(quiz.questions[4].question).toContain('OTA');
  });

  it('builds a Chinese quiz with valid answers and Chinese practice tasks', () => {
    const quiz = generateChineseLearningItem('水下编织篮子', 'quiz') as QuizItem;
    expect(quiz.title).toBe('水下编织篮子');
    expect(quiz.questions).toHaveLength(5);
    expect(quiz.passScore).toBe(70);
    for (const question of quiz.questions) {
      expect(question.options).toHaveLength(4);
      expect(new Set(question.options).size).toBe(4);
      expect(question.answerIndex).toBeGreaterThanOrEqual(0);
      expect(question.answerIndex).toBeLessThan(4);
      expect(hasChinese(question.explanation)).toBe(true);
    }
    expect(quiz.questions.some((question) => question.question.includes('水下编织篮子'))).toBe(true);
  });
});
