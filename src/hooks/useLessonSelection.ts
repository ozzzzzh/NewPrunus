import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { CourseLesson, KnowledgeSourceAnchor } from '../types';

export interface LessonSelection {
  text: string;
  left: number;
  top: number;
  anchor: KnowledgeSourceAnchor;
}

/**
 * Tracks text selection inside the lesson article and keeps the floating action
 * toolbar anchored to the selection while the reader scrolls. Selecting text is
 * also how excerpts are attached to the knowledge tree, so the toolbar must not
 * vanish on every scroll event.
 */
export function useLessonSelection(
  articleRef: RefObject<HTMLElement | null>,
  lesson: CourseLesson | undefined,
) {
  const [selectionAction, setSelectionAction] = useState<LessonSelection | null>(null);
  const lessonRef = useRef(lesson);
  lessonRef.current = lesson;
  const lessonId = lesson?.id ?? null;

  useEffect(() => {
    const article = articleRef.current;
    if (!article || !lessonId) return;

    let frame = 0;

    const dismiss = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      setSelectionAction(null);
    };

    const update = () => {
      frame = 0;
      const currentLesson = lessonRef.current;
      if (!currentLesson) return;
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
        setSelectionAction(null);
        return;
      }
      const range = selection.getRangeAt(0);
      if (!article.contains(range.commonAncestorContainer)) {
        setSelectionAction(null);
        return;
      }
      const text = selection.toString().replace(/\s+/g, ' ').trim();
      if (text.length < 2) {
        setSelectionAction(null);
        return;
      }
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setSelectionAction(null);
        return;
      }
      const startElement =
        range.startContainer.nodeType === Node.ELEMENT_NODE
          ? (range.startContainer as Element)
          : range.startContainer.parentElement;
      const block = startElement?.closest<HTMLElement>('[data-source-kind]');
      const sectionElement = startElement?.closest<HTMLElement>('[data-source-section-index]');
      const sectionIndex =
        block?.dataset.sourceSection ?? sectionElement?.dataset.sourceSectionIndex;
      const anchor: KnowledgeSourceAnchor = {
        lessonId: currentLesson.id,
        lessonTitle: currentLesson.title,
        ...(sectionIndex !== undefined ? { sectionIndex: Number(sectionIndex) } : {}),
        ...(block?.dataset.sourceKind ? { blockKind: block.dataset.sourceKind } : {}),
        ...(block?.dataset.sourceIndex ? { blockIndex: block.dataset.sourceIndex } : {}),
        quote: text.slice(0, 800),
      };
      setSelectionAction({
        text: text.slice(0, 800),
        left: Math.min(Math.max(rect.left + rect.width / 2, 80), window.innerWidth - 80),
        top: Math.max(72, rect.top - 10),
        anchor,
      });
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };

    document.addEventListener('selectionchange', schedule);
    document.addEventListener('keydown', onKeyDown);
    article.addEventListener('pointerup', schedule);
    article.addEventListener('keyup', schedule);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);

    return () => {
      document.removeEventListener('selectionchange', schedule);
      document.removeEventListener('keydown', onKeyDown);
      article.removeEventListener('pointerup', schedule);
      article.removeEventListener('keyup', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [articleRef, lessonId]);

  const dismissSelection = useCallback(() => setSelectionAction(null), []);
  const clearSelection = useCallback(() => {
    setSelectionAction(null);
    window.getSelection()?.removeAllRanges();
  }, []);

  return { selectionAction, setSelectionAction, dismissSelection, clearSelection };
}
