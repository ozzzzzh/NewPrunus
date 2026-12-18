import type { ZhCuratedPack } from './types';
import { esp32ZhPack } from './esp32';

const ZH_CURATED_PACKS: Record<string, ZhCuratedPack> = {
  esp32: esp32ZhPack,
};

export function getZhCuratedPack(id: string): ZhCuratedPack | undefined {
  return ZH_CURATED_PACKS[id];
}

export type { ZhCuratedPack };
