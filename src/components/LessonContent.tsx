import type { ReactNode } from 'react';
import { ExternalLink, Target } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';
import { cn } from '../lib/utils';
import type { CourseLesson } from '../types';
import { MarkdownBlocks, hasBlockMarkdown } from './MarkdownBlocks';
import { RichText } from './RichText';

/**
 * Read-only lesson article body (structured sections, sources and practice
 * task). Lesson state (loading, exercises, completion) stays in CourseView;
 * this component only renders the generated content so RichText blocks can
 * stay memoized and re-render independently of the surrounding workspace.
 */
export function LessonContent({
  lesson,
  children,
}: {
  lesson: CourseLesson;
  children?: ReactNode;
}) {
  const { t } = useAppPreferences();

  return (
    <>
      {lesson.sections && lesson.sections.length > 0 ? (
        <div className="mt-8 space-y-10">
          {lesson.sections.map((section, index) => (
            <section
              key={`${lesson.id}-section-${index}`}
              data-source-section-index={index}
              className={cn(index > 0 && 'border-t border-[var(--line)] pt-9')}
            >
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-[11px] font-semibold tracking-[0.18em] text-brand-300/60">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="font-display text-[22px] font-bold leading-snug tracking-tight text-white sm:text-[26px]">
                  <RichText text={section.heading} />
                </h3>
              </div>
              <div className="mt-4 space-y-5 text-[16px] leading-8 text-slate-300 sm:text-[16.5px]">
                {section.paragraphs.map((paragraph, paragraphIndex) =>
                  hasBlockMarkdown(paragraph) ? (
                    <div
                      key={paragraphIndex}
                      data-source-section={index}
                      data-source-kind="paragraph"
                      data-source-index={paragraphIndex}
                    >
                      <MarkdownBlocks text={paragraph} tone="lesson" />
                    </div>
                  ) : (
                    <p
                      key={paragraphIndex}
                      data-source-section={index}
                      data-source-kind="paragraph"
                      data-source-index={paragraphIndex}
                    >
                      <RichText text={paragraph} />
                    </p>
                  ),
                )}
              </div>
              {section.steps && section.steps.length > 0 ? (
                <ol className="mt-5 space-y-3">
                  {section.steps.map((step, stepIndex) => (
                    <li
                      key={stepIndex}
                      data-source-section={index}
                      data-source-kind="step"
                      data-source-index={stepIndex}
                      className="flex gap-3 text-[15.5px] leading-7 text-slate-300"
                    >
                      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[var(--line)] text-[11px] font-semibold text-slate-300">
                        {stepIndex + 1}
                      </span>
                      <div className="min-w-0">
                        {hasBlockMarkdown(step) ? (
                          <MarkdownBlocks text={step} tone="lesson" />
                        ) : (
                          <RichText text={step} />
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : null}
              {section.bullets && section.bullets.length > 0 ? (
                <ul className="mt-4 list-disc space-y-2.5 pl-6 text-[15.5px] leading-7 text-slate-300 marker:text-brand-300/70">
                  {section.bullets.map((bullet, bulletIndex) => (
                    <li
                      key={bulletIndex}
                      data-source-section={index}
                      data-source-kind="bullet"
                      data-source-index={bulletIndex}
                    >
                      {hasBlockMarkdown(bullet) ? (
                        <MarkdownBlocks text={bullet} tone="lesson" />
                      ) : (
                        <RichText text={bullet} />
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
              {section.keyTerms && section.keyTerms.length > 0 ? (
                <dl className="mt-5 grid gap-2.5 sm:grid-cols-2">
                  {section.keyTerms.map((entry, termIndex) => (
                    <div
                      key={termIndex}
                      data-source-section={index}
                      data-source-kind="term"
                      data-source-index={termIndex}
                      className="rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] p-3.5"
                    >
                      <dt className="text-[13px] font-semibold text-slate-100">
                        <RichText text={entry.term} />
                      </dt>
                      <dd className="mt-1 text-[13px] leading-6 text-slate-400">
                        <RichText text={entry.definition} />
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              {section.table ? (
                <div className="mt-5">
                  {section.table.caption ? (
                    <p className="mb-2 text-[12px] font-medium text-slate-500">
                      <RichText text={section.table.caption} />
                    </p>
                  ) : null}
                  <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
                    <table className="w-full min-w-[480px] border-collapse text-left text-[14px] leading-6 text-slate-300">
                      <thead>
                        <tr>
                          {section.table.columns.map((column, columnIndex) => (
                            <th
                              key={columnIndex}
                              scope="col"
                              className="border-b border-[var(--line)] bg-[var(--surface-faint)] px-3.5 py-2.5 text-[12px] font-semibold text-slate-400"
                            >
                              <RichText text={column} />
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {section.table.rows.map((row, rowIndex) => (
                          <tr
                            key={rowIndex}
                            className="border-b border-[var(--line-subtle)] last:border-b-0"
                          >
                            {row.map((cell, cellIndex) => (
                              <td
                                key={cellIndex}
                                data-source-section={index}
                                data-source-kind="table"
                                data-source-index={`${rowIndex}:${cellIndex}`}
                                className="px-3.5 py-2.5 align-top"
                              >
                                <RichText text={cell} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
              {section.quote ? (
                <blockquote
                  data-source-section={index}
                  data-source-kind="quote"
                  data-source-index="0"
                  className="reading-quote mt-5"
                >
                  {hasBlockMarkdown(section.quote.text) ? (
                    <MarkdownBlocks text={section.quote.text} tone="quote" />
                  ) : (
                    <p className="text-[15.5px] leading-7 text-slate-300">
                      <RichText text={section.quote.text} />
                    </p>
                  )}
                  {section.quote.source ? (
                    <footer className="mt-2 text-[12px] text-slate-500">
                      — <RichText text={section.quote.source} />
                    </footer>
                  ) : null}
                </blockquote>
              ) : null}
              {section.figure ? (
                <figure
                  data-source-section={index}
                  data-source-kind="figure"
                  data-source-index="0"
                  className="mt-5"
                >
                  <img
                    src={section.figure.url}
                    alt={section.figure.alt}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="max-h-[420px] w-full rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] object-contain"
                  />
                  {section.figure.caption ? (
                    <figcaption className="mt-2 text-center text-[12px] leading-5 text-slate-500">
                      <RichText text={section.figure.caption} />
                    </figcaption>
                  ) : null}
                </figure>
              ) : null}
              {section.callout ? (
                <aside
                  data-source-section={index}
                  data-source-kind="callout"
                  data-source-index="0"
                  className={cn(
                    'reading-callout mt-5',
                    section.callout.tone === 'warning'
                      ? 'reading-callout-warning'
                      : section.callout.tone === 'insight'
                        ? 'reading-callout-insight'
                        : 'reading-callout-tip',
                  )}
                >
                  <p className="text-[13px] font-semibold text-slate-100">
                    <RichText text={section.callout.title} />
                  </p>
                  {hasBlockMarkdown(section.callout.body) ? (
                    <div className="mt-1.5 text-[14px] leading-6 text-slate-400">
                      <MarkdownBlocks text={section.callout.body} className="space-y-2" />
                    </div>
                  ) : (
                    <p className="mt-1.5 text-[14px] leading-6 text-slate-400">
                      <RichText text={section.callout.body} />
                    </p>
                  )}
                </aside>
              ) : null}
              {section.code ? (
                <div
                  data-source-section={index}
                  data-source-kind="code"
                  data-source-index="0"
                  className="mt-5 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-code-2)]"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-[var(--line-subtle)] px-4 py-2.5 text-[11px] text-slate-500">
                    <span className="font-medium text-slate-400">
                      <RichText text={section.code.label} />
                    </span>
                    <span className="font-mono uppercase tracking-[0.12em]">
                      {section.code.language}
                    </span>
                  </div>
                  <pre className="custom-scroll overflow-x-auto p-4 text-[13px] leading-6 text-slate-200">
                    <code>{section.code.code}</code>
                  </pre>
                </div>
              ) : null}
            </section>
          ))}
        </div>
      ) : (
        <div
          data-source-section-index={0}
          className="mt-8 space-y-5 text-[16px] leading-8 text-slate-300 sm:text-[16.5px]"
        >
          {lesson.paragraphs.map((paragraph, index) =>
            hasBlockMarkdown(paragraph) ? (
              <div
                key={index}
                data-source-section={0}
                data-source-kind="paragraph"
                data-source-index={index}
              >
                <MarkdownBlocks text={paragraph} tone="lesson" />
              </div>
            ) : (
              <p
                key={index}
                data-source-section={0}
                data-source-kind="paragraph"
                data-source-index={index}
              >
                <RichText text={paragraph} />
              </p>
            ),
          )}
        </div>
      )}

      {lesson.sources && lesson.sources.length > 0 ? (
        <section className="mt-10 border-t border-[var(--line)] pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              {t('Sources')}
            </h3>
            <p className="text-[11px] text-slate-600">
              {t('References used while this lesson was generated.')}
            </p>
          </div>
          <ul className="mt-3 space-y-3">
            {lesson.sources.map((source, index) => {
              let host = '';
              if (source.url) {
                try {
                  host = new URL(source.url).hostname.replace(/^www\./, '');
                } catch {
                  host = '';
                }
              }
              return (
                <li key={`${source.title}-${index}-${source.url ?? source.locator ?? ''}`}>
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    {source.url ? (
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                        className="focus-ring group inline-flex items-baseline gap-1.5 text-sm font-medium text-slate-300 underline decoration-white/20 underline-offset-4 transition hover:text-white hover:decoration-white/60"
                      >
                        <RichText text={source.title} />
                        <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.8} />
                      </a>
                    ) : (
                      <span className="text-sm font-medium text-slate-300">
                        <RichText text={source.title} />
                      </span>
                    )}
                    {source.locator ? (
                      <span className="rounded-full border border-[var(--line)] bg-[var(--surface-faint)] px-2 py-0.5 text-[10px] font-medium text-slate-400">
                        <RichText text={source.locator} />
                      </span>
                    ) : null}
                    {source.kind === 'material' ? (
                      <span className="rounded-full border border-brand-400/20 bg-brand-500/10 px-2 py-0.5 text-[10px] font-medium text-brand-200">
                        {t('Material')}
                      </span>
                    ) : null}
                    {host ? (
                      <span className="text-[10px] tracking-wide text-slate-600">{host}</span>
                    ) : null}
                  </div>
                  {source.quote ? (
                    <p className="mt-1 max-w-4xl border-l-2 border-[var(--line)] pl-2.5 text-xs leading-5 text-slate-500">
                      “<RichText text={source.quote} />”
                    </p>
                  ) : source.description ? (
                    <p className="line-clamp-2 mt-1 max-w-4xl text-xs leading-5 text-slate-500">
                      <RichText text={source.description} />
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <div
        data-source-section={0}
        data-source-kind="practice"
        data-source-index="0"
        className="mt-8 rounded-2xl border border-brand-400/20 bg-brand-500/[0.07] p-5"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-brand-100">
          <Target className="h-4 w-4" strokeWidth={1.9} />
          {t('Practice task')}
        </div>
        <p className="mt-2 text-sm leading-6 text-slate-300">
          <RichText text={lesson.practice} />
        </p>
      </div>

      {children}
    </>
  );
}
