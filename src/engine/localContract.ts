import type { GoalHints, GoalKind, OutcomeContract, UiLanguage } from '../types';
import { uid } from '../lib/utils';

const GOAL_KINDS: GoalKind[] = ['skill', 'knowledge', 'credential', 'project'];

export function inferGoalKind(topic: string): GoalKind {
  if (/(考试|面试|证书|认证|exam|certif|interview|test)/i.test(topic)) return 'credential';
  if (/(项目|做出|开发板|应用|网站|原型|project|build|app|website|demo)/i.test(topic)) return 'project';
  if (/(原理|概念|理论|什么是|understand|theory|concept|what is)/i.test(topic)) return 'knowledge';
  return 'skill';
}

function normalizeGoalKind(value: unknown): GoalKind | undefined {
  return GOAL_KINDS.includes(value as GoalKind) ? (value as GoalKind) : undefined;
}

function weeklyLabel(minutes: number | undefined, zh: boolean): string {
  if (!minutes) return zh ? '未指定每周投入时间' : 'Weekly time budget is unspecified';
  const hours = Math.round((minutes / 60) * 10) / 10;
  return zh ? `假设每周可投入约 ${hours} 小时` : `Assumes about ${hours} hours per week`;
}

function levelLabel(level: GoalHints['currentLevel'], zh: boolean): string {
  if (level === 'new') return zh ? '假设从零开始' : 'Assumes you are starting from scratch';
  if (level === 'confident') return zh ? '假设已有一定基础，可跳过入门概念' : 'Assumes you already have some foundations';
  if (level === 'some') return zh ? '假设你了解少量基础，但还不熟练' : 'Assumes limited prior exposure';
  return zh ? '未指定当前基础' : 'Starting level is unspecified';
}

/**
 * Deterministic template drafts used when no external LLM is available.
 * They keep the product flow complete while clearly labelled as local drafts.
 */
export function buildLocalContracts(
  topic: string,
  language: UiLanguage,
  hints: GoalHints = {},
): OutcomeContract[] {
  const zh = language === 'zh';
  const goalKind = normalizeGoalKind(hints.goalKind) ?? inferGoalKind(topic);
  const weekly = hints.weeklyMinutes ?? 240;
  const cleanTopic = topic.trim() || (zh ? '这个主题' : 'this topic');
  const baseAssumptions = [
    levelLabel(hints.currentLevel, zh),
    weeklyLabel(hints.weeklyMinutes, zh),
    zh
      ? '这是本地模板草案，未参考外部资料验证，请根据实际需要修改。'
      : 'This is a local template draft without verified external sources. Edit it to fit your goal.',
  ];

  const build = (intensity: OutcomeContract['intensity']): OutcomeContract => {
    const suffix = intensity === 'minimal' ? (zh ? '（最短够用版）' : ' (shortest useful path)') : zh ? '（标准版）' : ' (standard path)';
    const statement = zh
      ? `能够围绕「${cleanTopic}」独立完成一个可验证的小成果，并清楚说明关键概念和取舍${suffix}`
      : `Be able to produce a small, verifiable outcome in ${cleanTopic} and explain the key ideas and trade-offs${suffix}`;
    const deliverables = zh
      ? intensity === 'minimal'
        ? ['一份可运行的成果或演示', '一页要点总结：做了什么、为什么这样做、怎么验证']
        : ['一个可演示的完整成果（仓库/文档/演示记录均可）', '一份验收说明，逐条对应验收标准', '一份常见错误与下一步改进清单']
      : intensity === 'minimal'
        ? ['One small working artifact or demo', 'A one-page summary of what you built, why, and how you verified it']
        : ['A complete demonstrable artifact (repo, document, or recorded demo)', 'A verification note mapped to each acceptance criterion', 'A short list of common pitfalls and next improvements'];
    const criteria = [
      {
        id: 'c1',
        text: zh ? `能用自己的话解释「${cleanTopic}」的核心机制与适用边界` : `Explain the core mechanism and boundaries of ${cleanTopic} in your own words`,
        evidence: zh ? '一段书面解释或口头讲解记录' : 'A short written explanation or recorded walkthrough',
      },
      {
        id: 'c2',
        text: zh ? '能完成一个与目标相关的小任务或作品' : 'Complete a small task or artifact tied to the goal',
        evidence: zh ? '可运行的代码/文档/作品链接，以及验证步骤' : 'A runnable artifact or document link plus verification steps',
      },
      {
        id: 'c3',
        text: zh ? '能识别至少两个常见错误并说明如何排查' : 'Identify at least two common mistakes and explain how to debug them',
        evidence: zh ? '错误清单与对应的修复/验证记录' : 'A pitfall list with the fix or verification for each',
      },
    ];
    return {
      id: uid('contract'),
      version: 1,
      intensity,
      goalKind,
      outcomeStatement: statement,
      deliverables,
      criteria,
      excluded: zh
        ? ['与本目标无关的完整学科体系', '为了凑字数而堆叠的术语和历史']
        : ['A full academic treatment unrelated to the goal', 'Terminology and history that only pad the outline'],
      assumptions: baseAssumptions,
      capstone: {
        title: zh ? `结业任务：${cleanTopic} 小成果` : `Capstone: a small ${cleanTopic} outcome`,
        description: zh
          ? '围绕目标完成一个可以被他人检查的小成果，并附上验收说明。'
          : 'Build a small artifact someone else can inspect, with a short verification note.',
        deliverables: zh ? ['最终成果文件或链接', '验收说明'] : ['Final artifact, file, or link', 'Verification note'],
        criteria: zh
          ? ['成果可运行或可阅读', '逐条对应验收标准', '说明关键取舍与下一步']
          : ['The artifact works or reads end-to-end', 'Each acceptance criterion is addressed', 'Key trade-offs and next steps are explained'],
      },
      estimatedMinutes: Math.max(90, Math.round(weekly * (intensity === 'minimal' ? 2 : 4))),
      engine: 'local',
    };
  };

  return [build('minimal'), build('standard')];
}
