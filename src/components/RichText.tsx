import { Fragment, createContext, useContext } from 'react';
import katex from 'katex';
import 'katex/dist/contrib/mhchem.mjs';

export const ReadingHighlightContext = createContext<readonly string[]>([]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderWithMarks(text: string, highlights: readonly string[], keyPrefix: number) {
  const phrases = highlights.filter((entry) => entry.length >= 2).sort((a, b) => b.length - a.length);
  if (phrases.length === 0 || !text) return text;
  const pattern = new RegExp(`(${phrases.map(escapeRegExp).join('|')})`, 'g');
  return text.split(pattern).map((piece, index) =>
    phrases.includes(piece) ? (
      <mark key={`${keyPrefix}-${index}`} className="reader-mark">
        {piece}
      </mark>
    ) : (
      <Fragment key={`${keyPrefix}-${index}`}>{piece}</Fragment>
    ),
  );
}

function parseMath(part: string): { expression: string; displayMode: boolean } | null {
  if (part.length > 4 && part.startsWith('$$') && part.endsWith('$$')) {
    return { expression: part.slice(2, -2), displayMode: true };
  }
  if (part.length > 2 && part.startsWith('$') && part.endsWith('$')) {
    return { expression: part.slice(1, -1), displayMode: false };
  }
  if (part.length > 4 && part.startsWith('\\[') && part.endsWith('\\]')) {
    return { expression: part.slice(2, -2), displayMode: true };
  }
  if (part.length > 4 && part.startsWith('\\(') && part.endsWith('\\)')) {
    return { expression: part.slice(2, -2), displayMode: false };
  }
  return null;
}

function renderMath(expression: string, displayMode: boolean): string | null {
  try {
    return katex.renderToString(expression, {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
    });
  } catch {
    return null;
  }
}

/**
 * Minimal inline formatter for generated prose: renders `inline code`,
 * **bold**, ==highlight==, ++underline++ and KaTeX math (including \ce chemistry),
 * without dangerously setting raw HTML outside KaTeX's sanitized renderer.
 */
export function RichText({ text }: { text: string }) {
  const userHighlights = useContext(ReadingHighlightContext);
  const parts = text.split(
    /(`[^`\n]+`|\*\*[^*\n]+\*\*|==[^=\n]+==|\+\+\+[^+\n]+(?:\+\+\+)|\+\+[^+\n]+(?:\+\+)|\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\])/g,
  );

  return (
    <>
      {parts.map((part, index) => {
        if (part.length >= 2 && part.startsWith('`') && part.endsWith('`')) {
          return (
            <code
              key={index}
              className="mx-0.5 rounded-md border border-white/[0.07] bg-white/[0.06] px-1.5 py-0.5 font-mono text-[0.88em] text-slate-100"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        if (part.length >= 4 && part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={index} className="font-semibold text-slate-100">
              {renderWithMarks(part.slice(2, -2), userHighlights, index)}
            </strong>
          );
        }
        if (part.length >= 4 && part.startsWith('==') && part.endsWith('==')) {
          return (
            <mark key={index} className="reading-highlight">
              {renderWithMarks(part.slice(2, -2), userHighlights, index)}
            </mark>
          );
        }
        if (part.length >= 6 && part.startsWith('+++') && part.endsWith('+++')) {
          return (
            <span key={index} className="reading-underline-strong">
              {renderWithMarks(part.slice(3, -3), userHighlights, index)}
            </span>
          );
        }
        if (part.length >= 4 && part.startsWith('++') && part.endsWith('++')) {
          return (
            <span key={index} className="reading-underline">
              {renderWithMarks(part.slice(2, -2), userHighlights, index)}
            </span>
          );
        }
        const math = parseMath(part);
        if (math) {
          const html = renderMath(math.expression, math.displayMode);
          if (html) {
            return (
              <span
                key={index}
                className={math.displayMode ? 'reading-math-block' : 'reading-math-inline'}
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          }
        }
        return (
          <Fragment key={index}>{renderWithMarks(part, userHighlights, index)}</Fragment>
        );
      })}
    </>
  );
}
