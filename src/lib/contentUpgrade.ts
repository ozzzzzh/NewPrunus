import { matchPack } from '../data/packs';
import { getZhCuratedPack } from '../data/zhPacks';
import { generateChineseLearningItem } from '../engine/generateZh';
import type { LearningItem, UserData } from '../types';

/**
 * Sentences that only appeared in the old, generic Chinese fallback pack.
 * They identify items that can now be replaced by authored content without
 * touching anything the learner created themselves.
 */
const LEGACY_GENERIC_MARKERS = [
  '画出领域地图',
  '它自然过渡到下一课',
  '做练习时先不要照着教程',
  '把下面的要点当作地图',
  '后面的里程碑会变成有意识的选择',
  '阶段的核心基石',
  '收藏资料会带来进步的错觉',
  '刚开始学习「',
  '下面哪种练习方式最能让',
];

function looksLikeOldGenericItem(item: LearningItem): boolean {
  if (item.packId !== 'fallback') return false;
  const serialized = JSON.stringify(item);
  return LEGACY_GENERIC_MARKERS.some((marker) => serialized.includes(marker));
}

function upgradeItem(item: LearningItem): LearningItem | null {
  if (!looksLikeOldGenericItem(item)) return null;
  const matched = matchPack(item.topic);
  if (!matched || !getZhCuratedPack(matched.id)) return null;

  // Regenerate with the original id so completed lesson/node/section/question
  // ids keep pointing at the same slot in progress objects.
  const fresh = generateChineseLearningItem(item.topic, item.type, { id: item.id });
  return {
    ...fresh,
    id: item.id,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    lastAccessedAt: item.lastAccessedAt,
    progress: item.progress,
  } as LearningItem;
}

/**
 * Upgrade old local items whose topic now has a hand-authored Chinese pack.
 * Returns the same object when nothing needs changing, so normal loads are cheap.
 */
export function upgradeCuratedChineseItems(data: UserData): UserData {
  let changed = false;
  const upgradedById = new Map<string, LearningItem>();
  const items = data.items.map((item) => {
    const upgraded = upgradeItem(item);
    if (upgraded) {
      changed = true;
      upgradedById.set(item.id, upgraded);
      return upgraded;
    }
    return item;
  });
  if (!changed) return data;

  const activity = data.activity.map((event) => {
    const upgraded = upgradedById.get(event.itemId);
    if (!upgraded) return event;
    if (event.unitId) {
      const label = unitTitle(upgraded, event.unitId);
      return label ? { ...event, label } : event;
    }
    if (upgraded.type === 'quiz') {
      const scored = /^(.*) — scored (\d+)%$/.exec(event.label);
      if (scored) return { ...event, label: `${upgraded.title} — scored ${scored[2]}%` };
    }
    return event;
  });

  return { ...data, items, activity };
}

function unitTitle(item: LearningItem, unitId: string): string | undefined {
  if (item.type === 'course') {
    return item.modules.flatMap((module) => module.lessons).find((lesson) => lesson.id === unitId)?.title;
  }
  if (item.type === 'roadmap') {
    return item.nodes.find((node) => node.id === unitId)?.title;
  }
  if (item.type === 'guide') {
    return item.sections.find((section) => section.id === unitId)?.title;
  }
  return undefined;
}
