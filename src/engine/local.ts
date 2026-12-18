import type { LearningItem, LearningType, UiLanguage } from '../types';
import { generateLearningItem } from './generate';
import { generateChineseLearningItem } from './generateZh';

/** Local generator dispatcher: English curated packs or a full Chinese outline. */
export function generateLocalLearningItem(
  topic: string,
  type: LearningType,
  language: UiLanguage,
): LearningItem {
  return language === 'zh'
    ? generateChineseLearningItem(topic, type)
    : generateLearningItem(topic, type);
}
