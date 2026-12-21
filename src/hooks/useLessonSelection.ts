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
    let pointerSelecting = false;
    let shiftSelecting = false;
    const selectionKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'];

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
      // Keep the toolbar hidden while a mouse/touch drag or Shift+Arrow
      // selection is still in progress; show it once the gesture ends.
      if (pointerSelecting || shiftSelecting) return;
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      pointerSelecting = true;
      dismiss();
    };

    const onPointerEnd = () => {
      if (!pointerSelecting) return;
      pointerSelecting = false;
      schedule();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dismiss();
        return;
      }
      if (event.shiftKey && selectionKeys.includes(event.key)) {
        shiftSelecting = true;
        dismiss();
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Shift' && shiftSelecting) {
        shiftSelecting = false;
      }
      if (selectionKeys.includes(event.key) || event.key === 'Shift' || (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a') {
        schedule();
      }
    };

    document.addEventListener('selectionchange', schedule);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    article.addEventListener('pointerdown', onPointerDown);
    article.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);

    return () => {
      document.removeEventListener('selectionchange', schedule);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      article.removeEventListener('pointerdown', onPointerDown);
      article.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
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
