/** Lowercase, normalize unicode and collapse punctuation into spaces. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hasCjk(value: string): boolean {
  return /[\u3400-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/.test(value);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Returns true when `keyword` appears in `topic`.
 * Latin keywords match on word boundaries so “ai” does not match “train”;
 * CJK keywords match as substrings because those languages do not use spaces.
 */
export function containsKeyword(topic: string, keyword: string): boolean {
  const haystack = normalizeText(topic);
  const needle = normalizeText(keyword);
  if (!haystack || !needle) return false;
  if (hasCjk(needle)) return haystack.includes(needle);

  const pattern = new RegExp(`(^|\\s)${escapeRegExp(needle)}(?=\\s|$)`, 'u');
  return pattern.test(haystack);
}
