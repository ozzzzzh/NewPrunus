import { describe, expect, it } from 'vitest';
// @ts-expect-error server/llm.mjs is plain ESM without a client type declaration
import { normalizeDetailChunk, normalizeExerciseSet } from '../../server/llm.mjs';
import { parseExerciseSet, parseLessonDetail, parseNodeDetail } from './llm';

/**
 * Contract tests: the same fixture goes through the server normalizers and the
 * client parsers, so schema drift between the two sides is caught by `npm test`.
 */
describe('server → client detail contract', () => {
  it('lesson detail survives server normalization and client parsing', () => {
    const serverDetail = normalizeDetailChunk(
      'lesson',
      {
        sections: [
          {
            heading: 'Ownership',
            paragraphs: ['Every value has exactly one owner.'],
            bullets: ['Moving transfers ownership.'],
          },
        ],
        practice: 'Explain why a move invalidates the original binding.',
      },
      'en',
    );
    const clientDetail = parseLessonDetail(serverDetail);
    expect(clientDetail.sections).toHaveLength(1);
    expect(clientDetail.sections?.[0].heading).toBe('Ownership');
    expect(clientDetail.paragraphs).toEqual(['Every value has exactly one owner.']);
    expect(clientDetail.practice).toContain('move');
  });

  it('node detail survives server normalization and client parsing', () => {
    const serverDetail = normalizeDetailChunk(
      'node',
      {
        why: 'Ownership is the rule behind every borrow-checker message.',
        practice: 'Sketch how a move changes the stack frame.',
        resources: [{ label: 'Rust Book', url: 'https://doc.rust-lang.org/book/' }],
      },
      'en',
    );
    const clientDetail = parseNodeDetail(serverDetail);
    expect(clientDetail.why).toContain('Ownership');
    expect(clientDetail.resources).toHaveLength(1);
  });

  it('exercise set detail survives server normalization and client parsing', () => {
    const question = {
      question: 'Which statement is true?',
      options: ['A', 'B', 'C', 'D'],
      answerIndex: 2,
      explanation: 'C is correct.',
    };
    const serverSet = normalizeExerciseSet({
      exercises: [question, { ...question, question: 'Second?' }, { ...question, question: 'Third?' }],
      followUpQuestions: ['Why does ownership matter?'],
    });
    const clientSet = parseExerciseSet(serverSet);
    expect(clientSet.exercises).toHaveLength(3);
    expect(clientSet.exercises[0].answerIndex).toBe(2);
    expect(clientSet.followUpQuestions).toHaveLength(1);
  });
});
