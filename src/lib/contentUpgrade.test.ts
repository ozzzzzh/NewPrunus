import { describe, expect, it } from 'vitest';
import type { CourseItem, UserData } from '../types';
import { upgradeCuratedChineseItems } from './contentUpgrade';

const NOW = '2026-01-01T00:00:00.000Z';

function legacyEsp32Course(): CourseItem {
  const id = 'course-legacy-esp32';
  return {
    id,
    type: 'course',
    topic: 'ESP32 固件开发',
    title: 'ESP32 固件开发',
    description: '旧版通用模板课程',
    level: 'Beginner',
    estimatedMinutes: 100,
    tags: ['学习路径'],
    packId: 'fallback',
    category: 'Development',
    language: 'zh',
    createdAt: NOW,
    updatedAt: NOW,
    lastAccessedAt: NOW,
    modules: [
      {
        id: `${id}-m0`,
        title: '看清全景',
        summary: '先明确覆盖什么。',
        lessons: [
          {
            id: `${id}-m0-l0`,
            title: '画出领域地图',
            summary: '梳理主要分支。',
            minutes: 25,
            paragraphs: ['这一课属于「看清全景」阶段。', '做练习时先不要照着教程一步步抄。'],
            practice: '用一页纸画出知识地图。',
          },
        ],
      },
    ],
    progress: { completedLessonIds: [`${id}-m0-l0`] },
  };
}

describe('upgradeCuratedChineseItems', () => {
  it('replaces old generic ESP32 items while preserving id, progress and timestamps', () => {
    const legacy = legacyEsp32Course();
    const data: UserData = {
      items: [legacy],
      activity: [
        {
          id: 'event-1',
          kind: 'lesson',
          label: '画出领域地图',
          itemId: legacy.id,
          unitId: `${legacy.id}-m0-l0`,
          at: NOW,
        },
      ],
    };

    const result = upgradeCuratedChineseItems(data);
    expect(result).not.toBe(data);
    const upgraded = result.items[0] as CourseItem;
    expect(upgraded.id).toBe(legacy.id);
    expect(upgraded.packId).toBe('esp32');
    expect(upgraded.language).toBe('zh');
    expect(upgraded.createdAt).toBe(NOW);
    expect(upgraded.progress.completedLessonIds).toEqual([`${legacy.id}-m0-l0`]);
    expect(upgraded.modules.flatMap((module) => module.lessons)).toHaveLength(12);
    expect(upgraded.modules[0].lessons[0].title).toBe('ESP32 系列芯片与引脚约束');
    expect(upgraded.modules[0].lessons[0].paragraphs.join(' ')).toContain('GPIO 34–39');
    expect(result.activity[0].label).toBe('ESP32 系列芯片与引脚约束');
  });

  it('leaves topics without an authored Chinese pack and non-legacy items untouched', () => {
    const generic: CourseItem = {
      ...legacyEsp32Course(),
      id: 'course-generic',
      topic: 'Rust 所有权',
      title: 'Rust 所有权',
      packId: 'fallback',
    };
    const curated = { ...legacyEsp32Course(), id: 'course-current', packId: 'esp32' };
    const data: UserData = { items: [generic, curated], activity: [] };
    const result = upgradeCuratedChineseItems(data);
    expect(result).toBe(data);
  });
});
