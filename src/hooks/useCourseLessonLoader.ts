import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppActions, useAppPreferences } from '../context/AppContext';
import {
  LlmClientError,
  describeLlmError,
  generateLessonDetail,
  generateLessonExercises,
} from '../engine/llm';
import { loadMaterialDocs } from '../lib/materialStore';
import { toMaterialExcerpts } from '../lib/materials';
import { dedupeRequest } from '../lib/requestRegistry';
import type { CourseItem, CourseLesson } from '../types';

interface LessonLoaderArgs {
  item: CourseItem;
  lesson: CourseLesson | undefined;
  moduleIndex: number;
  lessonIndex: number;
  canLazyLoad: boolean;
  loaded: boolean;
  hasExercises: boolean;
}

interface KeyedError {
  lessonId: string;
  message: string;
}

/**
 * Loads a lesson body and its post-lesson exercises on demand. Requests are
 * deduplicated and allowed to finish after the user switches lessons; results
 * are merged by lesson id so the generated content is never thrown away.
 */
export function useCourseLessonLoader({
  item,
  lesson,
  moduleIndex,
  lessonIndex,
  canLazyLoad,
  loaded,
  hasExercises,
}: LessonLoaderArgs) {
  const { updateItem, refreshAccount } = useAppActions();
  const { language } = useAppPreferences();
  const contentLanguage = item.language ?? language;
  const itemRef = useRef(item);
  itemRef.current = item;

  const [detailError, setDetailError] = useState<KeyedError | null>(null);
  const [exercisesError, setExercisesError] = useState<KeyedError | null>(null);
  const [exercisesUnavailableFor, setExercisesUnavailableFor] = useState<string | null>(null);
  const [detailRetryTick, setDetailRetryTick] = useState(0);
  const [exercisesRetryTick, setExercisesRetryTick] = useState(0);

  const lessonId = lesson?.id ?? null;
  const eligible = Boolean(lesson) && moduleIndex >= 0 && lessonIndex >= 0;
  const exercisesUnavailable = exercisesUnavailableFor === lessonId;

  useEffect(() => {
    if (!lessonId || loaded || !canLazyLoad || moduleIndex < 0 || lessonIndex < 0) return;
    const currentItem = itemRef.current;
    const key = `detail:${currentItem.id}:${lessonId}:${contentLanguage}`;
    setDetailError((previous) => (previous?.lessonId === lessonId ? null : previous));

    dedupeRequest(key, async () => {
      if (!lesson) {
        throw new LlmClientError('That lesson could not be found.', 'invalid_request', 0);
      }
      const materialIds = (currentItem.materials ?? []).map((material) => material.id);
      const docs = await loadMaterialDocs(materialIds);
      const excerpts =
        docs.length > 0
          ? toMaterialExcerpts(
              docs,
              [lesson.title, lesson.summary, ...(lesson.keyPoints ?? [])].join(' '),
            )
          : undefined;
      return generateLessonDetail(
        currentItem,
        moduleIndex,
        lessonIndex,
        contentLanguage,
        undefined,
        { contract: currentItem.outcomeContract, materials: excerpts },
      );
    })
      .then((detail) => {
        updateItem(currentItem.id, (current) => {
          if (current.type !== 'course') return current;
          const target = current.modules
            .flatMap((module) => module.lessons)
            .find((entry) => entry.id === lessonId);
          // Multiple subscribers may resolve the same deduplicated request;
          // only the first one that finds this lesson unloaded writes it.
          if (!target || target.detailLoaded) return current;
          return {
            ...current,
            modules: current.modules.map((module) => ({
              ...module,
              lessons: module.lessons.map((entry) =>
                entry.id !== lessonId
                  ? entry
                  : {
                      ...entry,
                      paragraphs: detail.paragraphs,
                      sections: detail.sections ?? entry.sections,
                      sources: detail.sources ?? entry.sources,
                      practice: detail.practice,
                      ...(detail.practiceTask ? { practiceTask: detail.practiceTask } : {}),
                      detailLoaded: true,
                    },
              ),
            })),
          };
        });
        void refreshAccount();
      })
      .catch((caught) => {
        if (caught instanceof LlmClientError && caught.code === 'cancelled') return;
        setDetailError({ lessonId, message: describeLlmError(caught, contentLanguage) });
      });
  }, [
    lessonId,
    loaded,
    canLazyLoad,
    moduleIndex,
    lessonIndex,
    contentLanguage,
    detailRetryTick,
    updateItem,
    refreshAccount,
  ]);

  useEffect(() => {
    if (!lessonId || hasExercises || moduleIndex < 0 || lessonIndex < 0) return;
    const currentItem = itemRef.current;
    const key = `exercises:${currentItem.id}:${lessonId}:${contentLanguage}`;
    setExercisesError((previous) => (previous?.lessonId === lessonId ? null : previous));

    dedupeRequest(key, () =>
      generateLessonExercises(currentItem, moduleIndex, lessonIndex, contentLanguage),
    )
      .then((set) => {
        setExercisesUnavailableFor(null);
        updateItem(currentItem.id, (current) => {
          if (current.type !== 'course') return current;
          const target = current.modules
            .flatMap((module) => module.lessons)
            .find((entry) => entry.id === lessonId);
          if (!target || (target.exercises && target.exercises.length > 0)) return current;
          return {
            ...current,
            modules: current.modules.map((module) => ({
              ...module,
              lessons: module.lessons.map((entry) =>
                entry.id !== lessonId
                  ? entry
                  : {
                      ...entry,
                      exercises: set.exercises,
                      followUpQuestions:
                        set.followUpQuestions.length > 0
                          ? set.followUpQuestions
                          : entry.followUpQuestions,
                    },
              ),
            })),
          };
        });
        void refreshAccount();
      })
      .catch((caught) => {
        if (caught instanceof LlmClientError && caught.code === 'cancelled') return;
        if (caught instanceof LlmClientError && caught.code === 'llm_not_configured') {
          setExercisesUnavailableFor(lessonId);
          return;
        }
        setExercisesError({ lessonId, message: describeLlmError(caught, contentLanguage) });
      });
  }, [
    lessonId,
    hasExercises,
    moduleIndex,
    lessonIndex,
    contentLanguage,
    exercisesRetryTick,
    updateItem,
    refreshAccount,
  ]);

  const currentDetailError = detailError?.lessonId === lessonId ? detailError.message : null;
  const currentExercisesError =
    exercisesError?.lessonId === lessonId ? exercisesError.message : null;

  const detailLoading =
    eligible && canLazyLoad && !loaded && currentDetailError === null;
  const exercisesLoading =
    eligible && !hasExercises && currentExercisesError === null && !exercisesUnavailable;

  const retryDetail = useCallback(() => setDetailRetryTick((value) => value + 1), []);
  const retryExercises = useCallback(() => setExercisesRetryTick((value) => value + 1), []);

  return {
    detailLoading,
    detailError: currentDetailError,
    exercisesLoading,
    exercisesError: currentExercisesError,
    exercisesUnavailable,
    retryDetail,
    retryExercises,
  };
}
