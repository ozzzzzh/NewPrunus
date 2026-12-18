/**
 * Turn authored paragraphs or summaries into a concise outline of 2-4 points.
 * Local curated content can provide explicit keyPoints; this is the fallback
 * used to keep all local items outline-shaped.
 */
export function deriveKeyPoints(
  paragraphs: string[] | undefined,
  fallback: string[],
  max = 4,
): string[] {
  const points: string[] = [];
  const seen = new Set<string>();

  for (const paragraph of paragraphs ?? []) {
    const text = paragraph.trim();
    if (!text) continue;
    const firstSentence = text.match(/^[\s\S]*?[。！？.!?](?=\s|$)/)?.[0] ?? text;
    const point = firstSentence.trim().slice(0, 180);
    const key = point.toLowerCase();
    if (!point || seen.has(key)) continue;
    seen.add(key);
    points.push(point);
    if (points.length >= max) break;
  }

  if (points.length > 0) return points;

  for (const entry of fallback) {
    const point = entry.trim().slice(0, 180);
    const key = point.toLowerCase();
    if (!point || seen.has(key)) continue;
    seen.add(key);
    points.push(point);
    if (points.length >= max) break;
  }
  return points;
}
