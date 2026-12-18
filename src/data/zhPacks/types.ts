import type { Category, Level, PackQuizQuestion, PackSnippet, Resource } from '../../types';
import type { ZhPackStage } from '../fallbackZh';

/** A hand-authored Chinese topic pack. Mirrors TopicPack but keeps Chinese copy first. */
export interface ZhCuratedPack {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  level: Level;
  category: Category;
  tags: string[];
  stages: ZhPackStage[];
  quiz: PackQuizQuestion[];
  resources: Resource[];
  snippets?: Record<number, PackSnippet>;
}
