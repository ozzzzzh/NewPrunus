import { RichText } from './RichText';

type Tone = 'compact' | 'lesson' | 'quote';

type TableBlock = {
  kind: 'table';
  header: string[];
  rows: string[][];
};

type Block =
  | { kind: 'code'; language: string; code: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'quote'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'heading'; text: string }
  | TableBlock;

const TABLE_SEPARATOR = /^:?-{3,}:?$/;

function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableStart(lines: string[], index: number): boolean {
  if (index + 1 >= lines.length) return false;
  const header = lines[index].trim();
  const separator = lines[index + 1].trim();
  if (!header.includes('|') || !separator.includes('|')) return false;
  const headerCells = splitTableRow(header);
  const separatorCells = splitTableRow(separator);
  return (
    headerCells.length > 0 &&
    separatorCells.length === headerCells.length &&
    separatorCells.every((cell) => TABLE_SEPARATOR.test(cell))
  );
}

export function parseMarkdownBlocks(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = line.trim().match(/^```([^\n]*)$/);
    if (fence) {
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push({ kind: 'code', language: fence[1].trim(), code: codeLines.join('\n') });
      continue;
    }

    if (isTableStart(lines, index)) {
      const header = splitTableRow(lines[index]);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].trim() && lines[index].includes('|')) {
        const cells = splitTableRow(lines[index]);
        rows.push(header.map((_, cellIndex) => cells[cellIndex] ?? ''));
        index += 1;
      }
      blocks.push({ kind: 'table', header, rows });
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (index < lines.length && /^\s*>\s?/.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^\s*>\s?/, ''));
        index += 1;
      }
      blocks.push({ kind: 'quote', text: quoteLines.join('\n') });
      continue;
    }

    const heading = line.match(/^#{1,4}\s+(.+)$/);
    if (heading) {
      blocks.push({ kind: 'heading', text: heading[1].trim() });
      index += 1;
      continue;
    }

    if (/^\s*(?:[-*+])\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]\s+/.test(line);
      const items: string[] = [];
      while (index < lines.length) {
        const current = lines[index];
        const match = ordered
          ? current.match(/^\s*\d+[.)]\s+(.+)$/)
          : current.match(/^\s*[-*+]\s+(.+)$/);
        if (!match) break;
        items.push(match[1].trim());
        index += 1;
      }
      if (items.length > 0) blocks.push({ kind: 'list', ordered, items });
      continue;
    }

    const paragraphLines: string[] = [];
    while (index < lines.length) {
      const current = lines[index];
      if (!current.trim()) break;
      if (
        current.trim().startsWith('```') ||
        isTableStart(lines, index) ||
        /^\s*>\s?/.test(current) ||
        /^#{1,4}\s+/.test(current) ||
        /^\s*(?:[-*+])\s+/.test(current) ||
        /^\s*\d+[.)]\s+/.test(current)
      ) {
        break;
      }
      paragraphLines.push(current);
      index += 1;
    }
    if (paragraphLines.length > 0) {
      blocks.push({ kind: 'paragraph', text: paragraphLines.join('\n') });
    }
  }

  return blocks;
}

/** True when the text needs block-level markdown rendering rather than a single paragraph. */
export function hasBlockMarkdown(text: string): boolean {
  if (!text) return false;
  if (text.includes('```')) return true;
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  if (lines.some((line) => /^\s*>\s?/.test(line) || /^#{1,4}\s+/.test(line))) return true;
  for (let index = 0; index < lines.length; index += 1) {
    if (isTableStart(lines, index)) return true;
  }
  return /^\s*(?:[-*+]|\d+[.)])\s+/m.test(text);
}

function paragraphClass(tone: Tone): string {
  if (tone === 'lesson') return 'whitespace-pre-wrap text-[16px] leading-8 sm:text-[16.5px]';
  if (tone === 'quote') return 'whitespace-pre-wrap text-[15.5px] leading-7 text-slate-300';
  return 'whitespace-pre-wrap text-sm leading-6';
}

/** Block-level markdown renderer shared by tutor/node content and lesson blocks. */
export function MarkdownBlocks({
  text,
  tone = 'compact',
  className,
}: {
  text: string;
  tone?: Tone;
  className?: string;
}) {
  const blocks = parseMarkdownBlocks(text);
  return (
    <div className={className ?? 'space-y-2.5'}>
      {blocks.map((block, blockIndex) => {
        if (block.kind === 'code') {
          return (
            <pre
              key={`code-${blockIndex}`}
              className="custom-scroll overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface-code-2)] p-3 text-[12px] leading-5 text-slate-200"
            >
              <code data-language={block.language || undefined}>{block.code}</code>
            </pre>
          );
        }
        if (block.kind === 'table') {
          return (
            <div
              key={`table-${blockIndex}`}
              className="custom-scroll my-1 overflow-x-auto rounded-xl border border-[var(--line)]"
            >
              <table className="w-full min-w-[420px] border-collapse text-left text-[13px] leading-5 text-slate-300">
                <thead>
                  <tr>
                    {block.header.map((cell, cellIndex) => (
                      <th
                        key={cellIndex}
                        scope="col"
                        className="border-b border-[var(--line)] bg-[var(--surface-faint)] px-3 py-2 text-[11px] font-semibold text-slate-400"
                      >
                        <RichText text={cell} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr key={rowIndex} className="border-b border-[var(--line-subtle)] last:border-b-0">
                      {row.map((cell, cellIndex) => (
                        <td key={cellIndex} className="px-3 py-2 align-top">
                          <RichText text={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (block.kind === 'quote') {
          return (
            <blockquote
              key={`quote-${blockIndex}`}
              className="border-l-2 border-[var(--line)] pl-3 text-sm leading-6 text-slate-400"
            >
              <p className={paragraphClass(tone)}>
                <RichText text={block.text} />
              </p>
            </blockquote>
          );
        }
        if (block.kind === 'heading') {
          return (
            <p key={`heading-${blockIndex}`} className="font-semibold text-slate-100">
              <RichText text={block.text} />
            </p>
          );
        }
        if (block.kind === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          return (
            <ListTag
              key={`list-${blockIndex}`}
              className={`space-y-1 pl-5 ${block.ordered ? 'list-decimal' : 'list-disc'} marker:text-brand-300/70`}
            >
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex} className={paragraphClass(tone)}>
                  <RichText text={item} />
                </li>
              ))}
            </ListTag>
          );
        }
        return (
          <p key={`paragraph-${blockIndex}`} className={paragraphClass(tone)}>
            <RichText text={block.text} />
          </p>
        );
      })}
    </div>
  );
}
