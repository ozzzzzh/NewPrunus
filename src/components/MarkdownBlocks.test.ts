import { describe, expect, it } from 'vitest';
import { hasBlockMarkdown, parseMarkdownBlocks } from './MarkdownBlocks';

describe('markdown block parser', () => {
  it('parses a GitHub style table with inline code cells', () => {
    const text = [
      'Before the table',
      '',
      '| Concept | Example |',
      '| --- | :---: |',
      '| Owner | `String` |',
      '| Borrow | `&String` |',
      '',
      'After the table',
    ].join('\n');
    expect(hasBlockMarkdown(text)).toBe(true);
    const blocks = parseMarkdownBlocks(text);
    expect(blocks.map((block) => block.kind)).toEqual(['paragraph', 'table', 'paragraph']);
    const table = blocks[1];
    expect(table.kind).toBe('table');
    if (table.kind === 'table') {
      expect(table.header).toEqual(['Concept', 'Example']);
      expect(table.rows).toEqual([
        ['Owner', '`String`'],
        ['Borrow', '`&String`'],
      ]);
    }
  });

  it('keeps fenced code intact and parses blockquotes', () => {
    const text = ['```ts', 'const owner = "Alice";', '```', '', '> A quoted line'].join('\n');
    expect(hasBlockMarkdown(text)).toBe(true);
    const blocks = parseMarkdownBlocks(text);
    expect(blocks).toEqual([
      { kind: 'code', language: 'ts', code: 'const owner = "Alice";' },
      { kind: 'quote', text: 'A quoted line' },
    ]);
  });

  it('keeps ordinary prose as plain paragraphs', () => {
    expect(hasBlockMarkdown('Every value has exactly one owner.')).toBe(false);
    const blocks = parseMarkdownBlocks('Every value has exactly one owner.');
    expect(blocks).toEqual([{ kind: 'paragraph', text: 'Every value has exactly one owner.' }]);
  });
});
