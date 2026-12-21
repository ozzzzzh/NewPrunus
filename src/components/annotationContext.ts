import { createContext } from 'react';
import type { HighlightColor } from '../types';

export interface HighlightMark {
  text: string;
  color: HighlightColor;
}

export interface AnnotationMark {
  text: string;
  note: string;
  /** 1-based badge number for notes; null for underline-only annotations. */
  number: number | null;
}

export const EMPTY_HIGHLIGHTS: readonly HighlightMark[] = [];
export const EMPTY_ANNOTATIONS: readonly AnnotationMark[] = [];
export const ReadingHighlightContext = createContext<readonly HighlightMark[]>(EMPTY_HIGHLIGHTS);
export const ReadingAnnotationContext = createContext<readonly AnnotationMark[]>(EMPTY_ANNOTATIONS);
/** Provided by the lesson reader; absent in read-only contexts such as shared paths. */
export const AnnotationRemoveContext = createContext<((text: string) => void) | null>(null);
