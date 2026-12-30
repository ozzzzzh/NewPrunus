import type { MaterialChunk, MaterialDoc, MaterialExcerpt, MaterialKind } from '../types';
import { uid } from './utils';

export const MAX_MATERIAL_CHARS = 60_000;
export const MAX_MATERIALS = 3;
export const MAX_PDF_PAGES = 50;
export const MAX_PDF_BYTES = 10 * 1024 * 1024;
const CHUNK_TARGET = 900;
const MAX_CHUNKS = 90;

function normalizeText(text: string): string {
  return text.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function splitLongText(text: string, maxLength: number): string[] {
  if (text.length <= maxLength) return [text];
  const parts: string[] = [];
  let rest = text;
  while (rest.length > maxLength) {
    let cut = rest.lastIndexOf('\n', maxLength);
    if (cut < maxLength * 0.4) cut = rest.lastIndexOf('。', maxLength);
    if (cut < maxLength * 0.4) cut = rest.lastIndexOf('. ', maxLength);
    if (cut < maxLength * 0.4) cut = rest.lastIndexOf(' ', maxLength);
    if (cut < maxLength * 0.4) cut = maxLength;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts.filter(Boolean);
}

/** Split pasted/uploaded text into bounded chunks with human-readable locators. */
export function chunkText(raw: string): MaterialChunk[] {
  const text = normalizeText(raw).slice(0, MAX_MATERIAL_CHARS);
  if (!text) return [];
  const blocks = text.split(/\n{2,}/);
  const chunks: MaterialChunk[] = [];
  let heading = '';
  let buffer: string[] = [];
  let bufferLength = 0;
  let part = 0;

  const flush = () => {
    if (buffer.length === 0) return;
    part += 1;
    for (const piece of splitLongText(buffer.join('\n\n'), CHUNK_TARGET * 2)) {
      chunks.push({
        id: `chunk-${part}-${chunks.length + 1}`,
        locator: heading ? `${heading} · part ${part}` : `Part ${part}`,
        text: piece,
      });
      if (chunks.length >= MAX_CHUNKS) break;
    }
    buffer = [];
    bufferLength = 0;
  };

  for (const block of blocks) {
    if (chunks.length >= MAX_CHUNKS) break;
    const trimmed = block.trim();
    if (!trimmed) continue;
    if (/^#{1,6}\s+/.test(trimmed) && trimmed.length < 140) {
      flush();
      heading = trimmed.replace(/^#{1,6}\s+/, '').slice(0, 120);
      continue;
    }
    if (bufferLength + trimmed.length > CHUNK_TARGET && buffer.length > 0) flush();
    buffer.push(trimmed);
    bufferLength += trimmed.length;
  }
  flush();
  return chunks;
}

export function chunkPdfPages(pages: string[]): MaterialChunk[] {
  const chunks: MaterialChunk[] = [];
  let totalChars = 0;
  for (let index = 0; index < pages.length && index < MAX_PDF_PAGES; index += 1) {
    const pageText = normalizeText(pages[index]);
    if (!pageText) continue;
    const remaining = MAX_MATERIAL_CHARS - totalChars;
    if (remaining <= 0) break;
    const usable = pageText.slice(0, remaining);
    const parts = splitLongText(usable, CHUNK_TARGET * 2);
    parts.forEach((piece, partIndex) => {
      if (chunks.length >= MAX_CHUNKS) return;
      chunks.push({
        id: `page-${index + 1}-${partIndex + 1}`,
        locator: parts.length > 1 ? `Page ${index + 1} · part ${partIndex + 1}` : `Page ${index + 1}`,
        text: piece,
      });
    });
    totalChars += usable.length;
  }
  return chunks;
}

export function createMaterialDoc(input: {
  kind: MaterialKind;
  title: string;
  text: string;
  sourceUrl?: string;
  pages?: number;
  chunks?: MaterialChunk[];
}): MaterialDoc {
  const chunks = input.chunks ?? chunkText(input.text);
  const chars = chunks.reduce((sum, chunk) => sum + chunk.text.length, 0);
  return {
    id: uid('material'),
    kind: input.kind,
    title: input.title.trim().slice(0, 200) || (input.kind === 'url' ? 'Web page' : 'Reference material'),
    ...(input.sourceUrl ? { sourceUrl: input.sourceUrl } : {}),
    chars,
    ...(input.pages ? { pages: input.pages } : {}),
    chunks,
  };
}

export async function extractPdfMaterial(file: File): Promise<MaterialDoc> {
  if (file.size > MAX_PDF_BYTES) {
    throw new Error('That PDF is too large. Keep it under 10 MB.');
  }
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const data = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data });
  const pdf = await loadingTask.promise;
  try {
    const pageCount = Math.min(pdf.numPages, MAX_PDF_PAGES);
    const pages: string[] = [];
    let totalChars = 0;
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ');
      pages.push(text);
      totalChars += text.length;
      if (totalChars >= MAX_MATERIAL_CHARS) break;
    }
    const chunks = chunkPdfPages(pages);
    if (chunks.length === 0) {
      throw new Error('This PDF looks like a scanned document. OCR is not supported yet — paste the text instead.');
    }
    return createMaterialDoc({
      kind: 'pdf',
      title: file.name.replace(/\.[^.]+$/, ''),
      text: '',
      pages: pdf.numPages,
      chunks,
    });
  } finally {
    await loadingTask.destroy();
  }
}

export async function readTextMaterial(file: File): Promise<MaterialDoc> {
  const text = (await file.text()).slice(0, MAX_MATERIAL_CHARS);
  if (!text.trim()) throw new Error('That file has no readable text.');
  const title = file.name.replace(/\.[^.]+$/, '');
  const doc = createMaterialDoc({ kind: 'text', title, text });
  if (doc.chunks.length === 0) throw new Error('That file has no readable text.');
  return doc;
}

function keywords(query: string): string[] {
  const lower = query.toLowerCase();
  const words = lower.match(/[a-z0-9][a-z0-9+#._-]{2,}/g) ?? [];
  const cjkRuns = lower.match(/[\u3400-\u9fff]{2,}/g) ?? [];
  const grams: string[] = [];
  for (const run of cjkRuns) {
    for (let i = 0; i < run.length - 1; i += 1) grams.push(run.slice(i, i + 2));
  }
  return [...new Set([...words, ...grams])].slice(0, 40);
}

export function toMaterialExcerpts(
  docs: MaterialDoc[],
  query: string,
  maxChars = 24_000,
): MaterialExcerpt[] {
  const terms = keywords(query);
  const excerpts: MaterialExcerpt[] = [];
  let remaining = maxChars;
  for (const doc of docs.slice(0, MAX_MATERIALS)) {
    if (remaining <= 0) break;
    const scored = doc.chunks.map((chunk, index) => {
      const lower = chunk.text.toLowerCase();
      const score = terms.reduce((sum, term) => sum + (lower.includes(term) ? 1 : 0), 0);
      return { chunk, index, score };
    });
    scored.sort((a, b) => b.score - a.score || a.index - b.index);
    const picked: { chunk: MaterialChunk; index: number }[] = [];
    let used = 0;
    for (const entry of scored) {
      if (entry.chunk.text.length > remaining - used) continue;
      picked.push(entry);
      used += entry.chunk.text.length;
      if (picked.length >= 8 || used >= 9_000) break;
    }
    if (picked.length === 0) continue;
    picked.sort((a, b) => a.index - b.index);
    excerpts.push({
      id: doc.id,
      title: doc.title,
      ...(doc.sourceUrl ? { url: doc.sourceUrl } : {}),
      kind: doc.kind,
      chunks: picked.map((entry) => entry.chunk),
    });
    remaining -= used;
  }
  return excerpts;
}
