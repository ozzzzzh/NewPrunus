import { Fragment, createContext, memo, useContext, useEffect, useState } from 'react';

export const EMPTY_HIGHLIGHTS: readonly string[] = [];
export const ReadingHighlightContext = createContext<readonly string[]>(EMPTY_HIGHLIGHTS);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const HIGHLIGHT_CACHE_LIMIT = 64;
const highlightCache = new Map<string, { phrases: string[]; pattern: RegExp }>();

function highlightMatcher(highlights: readonly string[]) {
  const phrases = highlights.filter((entry) => entry.length >= 2).sort((a, b) => b.length - a.length);
  if (phrases.length === 0) return null;
  const key = phrases.join('\u0000');
  const cached = highlightCache.get(key);
  if (cached) return cached;
  const entry = { phrases, pattern: new RegExp(`(${phrases.map(escapeRegExp).join('|')})`, 'g') };
  if (highlightCache.size >= HIGHLIGHT_CACHE_LIMIT) {
    const oldest = highlightCache.keys().next().value;
    if (oldest !== undefined) highlightCache.delete(oldest);
  }
  highlightCache.set(key, entry);
  return entry;
}

function renderWithMarks(text: string, highlights: readonly string[], keyPrefix: number) {
  const matcher = highlightMatcher(highlights);
  if (!matcher || !text) return text;
  return text.split(matcher.pattern).map((piece, index) =>
    matcher.phrases.includes(piece) ? (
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

type KatexModule = typeof import('katex');

let katexLoader: Promise<KatexModule> | null = null;

/**
 * KaTeX, its stylesheet and the mhchem extension are only downloaded when the
 * learner actually encounters a formula, keeping them out of the initial bundle.
 */
function loadKatex(): Promise<KatexModule> {
  if (!katexLoader) {
    katexLoader = Promise.all([
      import('katex'),
      import('katex/dist/contrib/mhchem.mjs'),
      import('katex/dist/katex.min.css'),
    ])
      .then(([module]) => module)
      .catch((error) => {
        katexLoader = null;
        throw error;
      });
  }
  return katexLoader;
}

const MATH_CACHE_LIMIT = 400;
const mathCache = new Map<string, string | null>();

function rememberMath(key: string, html: string | null) {
  if (mathCache.size >= MATH_CACHE_LIMIT) {
    const oldest = mathCache.keys().next().value;
    if (oldest !== undefined) mathCache.delete(oldest);
  }
  mathCache.set(key, html);
}

function MathSpan({ expression, displayMode }: { expression: string; displayMode: boolean }) {
  const key = `${displayMode ? 'D' : 'I'}:${expression}`;
  const [html, setHtml] = useState<string | null | undefined>(() => mathCache.get(key));

  useEffect(() => {
    if (mathCache.has(key)) {
      setHtml(mathCache.get(key));
      return;
    }
    let active = true;
    loadKatex()
      .then((katex) => {
        let rendered: string | null = null;
        try {
          rendered = katex.renderToString(expression, {
            displayMode,
            throwOnError: false,
            strict: 'ignore',
            trust: false,
          });
        } catch {
          rendered = null;
        }
        rememberMath(key, rendered);
        if (active) setHtml(rendered);
      })
      .catch(() => {
        if (active) setHtml(null);
      });
    return () => {
      active = false;
    };
  }, [key, expression, displayMode]);

  const className = displayMode ? 'reading-math-block' : 'reading-math-inline';
  if (html) {
    return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
  }
  return (
    <span className={className} aria-label={expression}>
      {expression}
    </span>
  );
}

const TOKEN_PATTERN =
  /(`[^`\n]+`|\*\*[^*\n]+\*\*|==[^=\n]+==|\+\+\+[^+\n]+(?:\+\+\+)|\+\+[^+\n]+(?:\+\+)|\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\])/g;

/**
 * Minimal inline formatter for generated prose: renders `inline code`,
 * **bold**, ==highlight==, ++underline++ and KaTeX math (including \ce chemistry),
 * without dangerously setting raw HTML outside KaTeX's sanitized renderer.
 */
export const RichText = memo(function RichText({ text }: { text: string }) {
  const userHighlights = useContext(ReadingHighlightContext);
  const parts = text.split(TOKEN_PATTERN);

  return (
    <>
      {parts.map((part, index) => {
        if (part.length >= 2 && part.startsWith('`') && part.endsWith('`')) {
          return (
            <code
              key={index}
              className="mx-0.5 rounded-md border border-[var(--line)] bg-[var(--surface-hover)] px-1.5 py-0.5 font-mono text-[0.88em] text-slate-100"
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
          return <MathSpan key={index} expression={math.expression} displayMode={math.displayMode} />;
        }
        return (
          <Fragment key={index}>{renderWithMarks(part, userHighlights, index)}</Fragment>
        );
      })}
    </>
  );
});
