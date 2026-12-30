import { describe, expect, it } from 'vitest';
import type { LearningItem } from '../types';
import { getShortCourseName, getShortLessonTitle, getTopicTags } from './courseMeta';

const item = (title: string, tags: string[] = []): LearningItem =>
  ({ title, topic: title, tags }) as LearningItem;

describe('course paper metadata', () => {
  it('keeps only the short lesson name before a subtitle colon', () => {
    expect(
      getShortLessonTitle('间距阶梯：以 4px/8px 网格收敛为不超过 5 档'),
    ).toBe('间距阶梯');
    expect(getShortLessonTitle('Derived state & lifting')).toBe('Derived state & lifting');
  });

  it('uses deliberate short course names for paper tabs', () => {
    expect(getShortCourseName(item('PostgreSQL Performance Tuning'), 'zh')).toBe('PostgreSQL 调优');
    expect(getShortCourseName(item('PostgreSQL Performance Tuning'), 'en')).toBe('PostgreSQL tuning');
    expect(getShortCourseName(item('前端 UI 基础：用 HTML 与 CSS 手写响应式单页'), 'zh')).toBe(
      '前端 UI 基础',
    );
    expect(getShortCourseName(item('Alpha topic'), 'en')).toBe('Alpha topic');
  });

  it('maps concrete study topics instead of type and level labels', () => {
    expect(getTopicTags(item('PostgreSQL performance tuning'), 'zh')).toEqual([
      'SQL',
      '索引',
      '执行计划',
    ]);
    expect(getTopicTags(item('ESP32 embedded systems'), 'zh')).toEqual(['嵌入式', '原理图', 'PCB']);
    expect(getTopicTags(item('Frontend UI basics'), 'zh')).toEqual(['HTML', 'CSS', '响应式布局']);
    expect(getTopicTags(item('React'), 'en')).toEqual(['HTML', 'CSS', 'Responsive layout']);
  });
});
