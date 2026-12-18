import type { TopicPack } from '../../types';
import { containsKeyword, normalizeText } from '../../lib/text';
import { devopsPack } from './devops';
import { dsaPack } from './dsa';
import { esp32Pack } from './esp32';
import { frontendPack } from './frontend';
import { mlPack } from './ml';
import { pythonPack } from './python';
import { reactPack } from './react';
import { searchPack } from './search';
import { securityPack } from './security';
import { sqlPack } from './sql';
import { systemDesignPack } from './systemDesign';

export const CURATED_PACKS: TopicPack[] = [
  frontendPack,
  reactPack,
  pythonPack,
  sqlPack,
  systemDesignPack,
  esp32Pack,
  mlPack,
  devopsPack,
  dsaPack,
  securityPack,
  searchPack,
];

const PACKS_BY_ID = new Map(CURATED_PACKS.map((pack) => [pack.id, pack]));

export function getPackById(id: string): TopicPack | undefined {
  return PACKS_BY_ID.get(id);
}

/**
 * Find the curated pack whose keyword best matches the learner's goal.
 * Longer, more specific keyword matches win over short generic ones.
 */
export function matchPack(topic: string): TopicPack | null {
  const normalizedTopic = normalizeText(topic);
  if (!normalizedTopic) return null;

  let best: { pack: TopicPack; score: number } | null = null;

  for (const pack of CURATED_PACKS) {
    let packScore = 0;
    for (const keyword of pack.keywords) {
      if (!containsKeyword(topic, keyword)) continue;
      const normalizedKeyword = normalizeText(keyword);
      let score = 20 + normalizedKeyword.length * 4;
      if (normalizedKeyword === normalizedTopic) score += 120;
      else if (normalizedTopic.startsWith(`${normalizedKeyword} `)) score += 18;
      packScore = Math.max(packScore, score);
    }
    if (packScore > 0 && (!best || packScore > best.score)) {
      best = { pack, score: packScore };
    }
  }

  return best?.pack ?? null;
}
