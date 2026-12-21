import type { TutorContext } from '../engine/llm';
import type { CourseItem, CourseLesson, CourseModule, UiLanguage } from '../types';

export function buildCourseTutorContext(
  item: CourseItem,
  lesson: CourseLesson,
  module: CourseModule | undefined,
  language: UiLanguage,
): TutorContext {
  const content =
    lesson.sections && lesson.sections.length > 0
      ? lesson.sections
          .map((section) => {
            const lines = [`## ${section.heading}`, ...section.paragraphs];
            if (section.keyTerms?.length) {
              lines.push(...section.keyTerms.map((entry) => `- ${entry.term}: ${entry.definition}`));
            }
            if (section.steps?.length) {
              lines.push(...section.steps.map((step, index) => `${index + 1}. ${step}`));
            }
            if (section.bullets?.length) {
              lines.push(...section.bullets.map((bullet) => `- ${bullet}`));
            }
            if (section.table) {
              lines.push(
                `| ${section.table.columns.join(' | ')} |`,
                `| ${section.table.columns.map(() => '---').join(' | ')} |`,
                ...section.table.rows.map((row) => `| ${row.join(' | ')} |`),
              );
            }
            if (section.quote) {
              lines.push(
                `> ${section.quote.text}${section.quote.source ? ` — ${section.quote.source}` : ''}`,
              );
            }
            if (section.figure) {
              lines.push(
                `[Figure: ${section.figure.alt}${section.figure.caption ? ` — ${section.figure.caption}` : ''}]`,
              );
            }
            if (section.callout) {
              lines.push(`> ${section.callout.title}: ${section.callout.body}`);
            }
            if (section.code) {
              lines.push(`\`\`\`${section.code.language}\n${section.code.code}\n\`\`\``);
            }
            return lines.join('\n');
          })
          .join('\n\n')
      : lesson.paragraphs.join('\n\n');
  const sourceLines = lesson.sources?.length
    ? [
        'Sources attached to this lesson:',
        ...lesson.sources.map((source) =>
          `- ${source.title}${source.url ? `: ${source.url}` : source.locator ? ` (${source.locator})` : ''}`,
        ),
      ].join('\n')
    : '';
  return {
    type: 'course',
    topic: item.topic,
    itemTitle: item.title,
    level: item.level,
    language,
    moduleTitle: module?.title,
    moduleSummary: module?.summary,
    lessonTitle: lesson.title,
    lessonSummary: lesson.summary,
    keyPoints: lesson.keyPoints ?? [],
    content: sourceLines ? `${content}\n\n${sourceLines}` : content,
    practice: lesson.practice,
  };
}
