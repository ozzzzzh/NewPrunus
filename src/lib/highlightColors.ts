import type { HighlightColor } from '../types';

export const DEFAULT_HIGHLIGHT_COLOR: HighlightColor = 'yellow';

export interface HighlightColorOption {
  id: HighlightColor;
  /** Translation key (English source string). */
  label: string;
  swatch: string;
}

export const HIGHLIGHT_COLORS: readonly HighlightColorOption[] = [
  { id: 'yellow', label: 'Yellow highlight', swatch: '#eab308' },
  { id: 'green', label: 'Green highlight', swatch: '#7ea375' },
  { id: 'blue', label: 'Blue highlight', swatch: '#60a5fa' },
  { id: 'pink', label: 'Pink highlight', swatch: '#f472b6' },
  { id: 'purple', label: 'Purple highlight', swatch: '#a78bfa' },
];

export function isHighlightColor(value: unknown): value is HighlightColor {
  return (
    typeof value === 'string' && HIGHLIGHT_COLORS.some((option) => option.id === value)
  );
}

export function highlightSwatch(color: HighlightColor): string {
  return HIGHLIGHT_COLORS.find((option) => option.id === color)?.swatch ?? HIGHLIGHT_COLORS[0].swatch;
}
