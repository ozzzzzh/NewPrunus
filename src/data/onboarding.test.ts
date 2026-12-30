import { describe, expect, it } from 'vitest';
import { ONBOARDING_COURSE_ID, buildOnboardingCourse } from './onboarding';

describe('onboarding course', () => {
  it('builds a complete bilingual structured starter course', () => {
    for (const language of ['en', 'zh'] as const) {
      const course = buildOnboardingCourse(language);
      expect(course.id).toBe(ONBOARDING_COURSE_ID);
      expect(course.type).toBe('course');
      expect(course.modules).toHaveLength(1);
      const lessons = course.modules[0].lessons;
      expect(lessons).toHaveLength(3);
      for (const lesson of lessons) {
        expect(lesson.paragraphs.length).toBeGreaterThan(0);
        expect(lesson.practiceTask?.steps.length).toBeGreaterThanOrEqual(3);
        expect(lesson.practiceTask?.successCriteria?.length).toBeGreaterThanOrEqual(2);
        expect(lesson.exercises?.length).toBeGreaterThan(0);
      }
      expect(course.outcomeContract?.criteria.length).toBeGreaterThanOrEqual(2);
    }
    expect(buildOnboardingCourse('zh').title).not.toBe(buildOnboardingCourse('en').title);
  });
});
