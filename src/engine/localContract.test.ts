import { describe, expect, it } from 'vitest';
import { buildLocalContracts, inferGoalKind } from './localContract';

describe('local contract drafts', () => {
  it('creates a minimal and a standard editable contract', () => {
    const drafts = buildLocalContracts('Rust ownership', 'en', { currentLevel: 'some', weeklyMinutes: 300 });
    expect(drafts.map((draft) => draft.intensity)).toEqual(['minimal', 'standard']);
    for (const draft of drafts) {
      expect(draft.engine).toBe('local');
      expect(draft.version).toBe(1);
      expect(draft.outcomeStatement).toContain('Rust ownership');
      expect(draft.criteria.length).toBeGreaterThanOrEqual(2);
      expect(draft.deliverables.length).toBeGreaterThan(0);
      expect(draft.capstone.title).toBeTruthy();
      expect(draft.assumptions.join(' ')).toContain('local template');
    }
    expect(drafts[1].estimatedMinutes).toBeGreaterThan(drafts[0].estimatedMinutes);
  });

  it('writes Chinese drafts when the UI language is Chinese', () => {
    const [draft] = buildLocalContracts('ESP32 固件开发', 'zh');
    expect(draft.outcomeStatement).toContain('ESP32 固件开发');
    expect(draft.assumptions.join(' ')).toContain('本地模板');
    expect(draft.criteria.length).toBeGreaterThanOrEqual(2);
  });

  it('infers a useful goal kind from the goal text', () => {
    expect(inferGoalKind('通过 AWS 认证考试')).toBe('credential');
    expect(inferGoalKind('做出一个 ESP32 小项目')).toBe('project');
    expect(inferGoalKind('什么是编译器优化')).toBe('knowledge');
    expect(inferGoalKind('Rust ownership')).toBe('skill');
  });
});
