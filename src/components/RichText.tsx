import { Fragment, createContext, memo, useContext, useEffect, useState } from 'react';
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

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const PHRASE_CACHE_LIMIT = 64;
const phraseCache = new Map<string, RegExp>();

function phrasePattern(phrases: string[]): RegExp {
  const key = phrases.join('\u0000');
  const cached = phraseCache.get(key);
  if (cached) return cached;
  const pattern = new RegExp(`(${phrases.map(escapeRegExp).join('|')})`, 'g');
  if (phraseCache.size >= PHRASE_CACHE_LIMIT) {
    const oldest = phraseCache.keys().next().value;
    if (oldest !== undefined) phraseCache.delete(oldest);
  }
  phraseCache.set(key, pattern);
  return pattern;
}

function renderWithMarks(
  text: string,
  highlights: readonly HighlightMark[],
  annotations: readonly AnnotationMark[],
  keyPrefix: number,
) {
  if (!text) return text;
  const colors: Record<string, HighlightColor> = {};
  for (const mark of highlights) {
    if (mark.text.length < 2) continue;
    if (!(mark.text in colors)) colors[mark.text] = mark.color;
  }
  const annotationMap: Record<string, AnnotationMark> = {};
  for (const mark of annotations) {
    if (mark.text.length < 2) continue;
    if (!(mark.text in annotationMap)) annotationMap[mark.text] = mark;
  }
  const phraseSet = new Set([...Object.keys(colors), ...Object.keys(annotationMap)]);
  if (phraseSet.size === 0) return text;
  const phrases = [...phraseSet].sort((a, b) => b.length - a.length);
  return text.split(phrasePattern(phrases)).map((piece, index) => {
    const color = Object.prototype.hasOwnProperty.call(colors, piece) ? colors[piece] : null;
    const annotation = Object.prototype.hasOwnProperty.call(annotationMap, piece)
      ? annotationMap[piece]
      : null;
    if (!color && !annotation) {
      return <Fragment key={`${keyPrefix}-${index}`}>{piece}</Fragment>;
    }
    const content = color ? (
      <mark
        className={`reader-mark${annotation ? ' reader-annotation-mark' : ''}`}
        data-color={color}
      >
        {piece}
      </mark>
    ) : (
      <span className="reader-annotation">{piece}</span>
    );
    return (
      <Fragment key={`${keyPrefix}-${index}`}>
        {content}
        {annotation?.note ? (
          <sup className="reader-annotation-ref">
            <span
              className="reader-annotation-badge"
              tabIndex={0}
              title={annotation.note}
              aria-label={`${annotation.number ? `${annotation.number}. ` : ''}${annotation.note}`}
            >
              <span className="reader-annotation-number">{annotation.number ?? '•'}</span>
              <span role="tooltip" className="reader-annotation-tip">
                {annotation.note}
              </span>
            </span>
          </sup>
        ) : null}
      </Fragment>
    );
  });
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
  const userAnnotations = useContext(ReadingAnnotationContext);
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
              {renderWithMarks(part.slice(2, -2), userHighlights, userAnnotations, index)}
            </strong>
          );
        }
        if (part.length >= 4 && part.startsWith('==') && part.endsWith('==')) {
          return (
            <mark key={index} className="reading-highlight">
              {renderWithMarks(part.slice(2, -2), userHighlights, userAnnotations, index)}
            </mark>
          );
        }
        if (part.length >= 6 && part.startsWith('+++') && part.endsWith('+++')) {
          return (
            <span key={index} className="reading-underline-strong">
              {renderWithMarks(part.slice(3, -3), userHighlights, userAnnotations, index)}
            </span>
          );
        }
        if (part.length >= 4 && part.startsWith('++') && part.endsWith('++')) {
          return (
            <span key={index} className="reading-underline">
              {renderWithMarks(part.slice(2, -2), userHighlights, userAnnotations, index)}
            </span>
          );
        }
        const math = parseMath(part);
        if (math) {
          return <MathSpan key={index} expression={math.expression} displayMode={math.displayMode} />;
        }
        return (
          <Fragment key={index}>{renderWithMarks(part, userHighlights, userAnnotations, index)}</Fragment>
        );
      })}
    </>
  );
});
