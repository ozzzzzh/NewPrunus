import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useAppPreferences } from '../context/AppContext';
import { AnnotationRemoveContext } from './annotationContext';

const DELETE_THRESHOLD = 84;
const POP_DURATION_MS = 380;
const CLOSE_DELAY_MS = 240;

interface Anchor {
  left: number;
  top: number;
  below: boolean;
}

/**
 * Superscript annotation badge with a hoverable note bubble. The bubble can be
 * dragged away (QQ-style): releasing after the threshold pops it and deletes
 * the annotation; releasing earlier snaps it back.
 */
export function AnnotationBubble({
  text,
  note,
  number,
}: {
  text: string;
  note: string;
  number: number | null;
}) {
  const { t } = useAppPreferences();
  const removeAnnotation = useContext(AnnotationRemoveContext);
  const canDelete = Boolean(removeAnnotation);
  const badgeRef = useRef<HTMLSpanElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const popTimerRef = useRef<number | null>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number } | null>(null);
  const offsetRef = useRef({ x: 0, y: 0 });
  const armedRef = useRef(false);

  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [armed, setArmed] = useState(false);
  const [popping, setPopping] = useState(false);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(
    (delay = CLOSE_DELAY_MS) => {
      if (dragRef.current) return;
      clearCloseTimer();
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        if (!dragRef.current) {
          setOpen(false);
          setPopping(false);
        }
      }, delay);
    },
    [clearCloseTimer],
  );

  const openBubble = useCallback(() => {
    if (popping) return;
    clearCloseTimer();
    const badge = badgeRef.current;
    if (!badge) return;
    const rect = badge.getBoundingClientRect();
    const below = rect.top < 230;
    setAnchor({
      left: rect.left + rect.width / 2,
      top: below ? rect.bottom + 10 : rect.top - 6,
      below,
    });
    offsetRef.current = { x: 0, y: 0 };
    armedRef.current = false;
    setOffset({ x: 0, y: 0 });
    setArmed(false);
    setOpen(true);
  }, [clearCloseTimer, popping]);

  useEffect(() => {
    if (!open) return;
    const onScrollOrResize = () => {
      if (!dragRef.current) {
        setPopping(false);
        setOpen(false);
      }
    };
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open]);

  useEffect(
    () => () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
    },
    [],
  );

  const resetDrag = () => {
    dragRef.current = null;
    offsetRef.current = { x: 0, y: 0 };
    armedRef.current = false;
    setOffset({ x: 0, y: 0 });
    setArmed(false);
    setDragging(false);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!canDelete || popping) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    clearCloseTimer();
    const element = event.currentTarget;
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      // Capture is best-effort; drag still works while the pointer stays inside.
    }
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    };
    offsetRef.current = { x: 0, y: 0 };
    armedRef.current = false;
    setOffset({ x: 0, y: 0 });
    setArmed(false);
    setDragging(true);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    const next = { x: event.clientX - drag.startX, y: event.clientY - drag.startY };
    offsetRef.current = next;
    const isArmed = Math.hypot(next.x, next.y) >= DELETE_THRESHOLD;
    armedRef.current = isArmed;
    setOffset(next);
    setArmed(isArmed);
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore release failures.
    }
    setDragging(false);

    if (!cancelled && armedRef.current && removeAnnotation) {
      clearCloseTimer();
      armedRef.current = false;
      setArmed(false);
      setPopping(true);
      const textToRemove = text;
      popTimerRef.current = window.setTimeout(() => {
        popTimerRef.current = null;
        setPopping(false);
        setOpen(false);
        removeAnnotation(textToRemove);
      }, POP_DURATION_MS);
      return;
    }

    resetDrag();
    scheduleClose(420);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => finishDrag(event, false);
  const handlePointerCancel = (event: ReactPointerEvent<HTMLDivElement>) =>
    finishDrag(event, true);
  const handleLostPointerCapture = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current) finishDrag(event, true);
  };

  const anchorStyle = anchor
    ? ({
        left: anchor.left,
        top: anchor.top,
        transform: anchor.below ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
        '--drag-x': `${offset.x}px`,
        '--drag-y': `${offset.y}px`,
        '--drag-rotate': `${Math.max(-12, Math.min(12, offset.x / 16))}deg`,
        '--drag-scale': `${Math.max(0.8, 1 - Math.hypot(offset.x, offset.y) / 720)}`,
      } as CSSProperties)
    : undefined;

  return (
    <>
      <sup className="reader-annotation-ref">
        <span
          ref={badgeRef}
          className="reader-annotation-badge"
          tabIndex={0}
          aria-label={`${number ? `${number}. ` : ''}${note}`}
          onMouseEnter={openBubble}
          onMouseLeave={() => scheduleClose()}
          onFocus={openBubble}
          onBlur={() => scheduleClose()}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            if (!open) openBubble();
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setOpen(false);
            } else if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              if (open) setOpen(false);
              else openBubble();
            }
          }}
        >
          <span className="reader-annotation-number">{number ?? '•'}</span>
        </span>
      </sup>

      {open && anchor && typeof document !== 'undefined'
        ? createPortal(
            <div
              className={`annotation-bubble-anchor fixed z-[80] ${popping ? 'annotation-bubble-anchor--popping' : ''}`}
              style={anchorStyle}
            >
              <div className="annotation-burst" aria-hidden="true">
                {popping
                  ? Array.from({ length: 10 }, (_, index) => {
                      const angle = (Math.PI * 2 * index) / 10 + 0.25;
                      const distance = 26 + (index % 3) * 8;
                      return (
                        <span
                          key={index}
                          style={
                            {
                              '--burst-x': `${Math.cos(angle) * distance}px`,
                              '--burst-y': `${Math.sin(angle) * distance}px`,
                              animationDelay: `${(index % 3) * 18}ms`,
                            } as CSSProperties
                          }
                        />
                      );
                    })
                  : null}
              </div>
              <div
                role="tooltip"
                data-dragging={dragging ? 'true' : 'false'}
                data-armed={armed ? 'true' : 'false'}
                data-popping={popping ? 'true' : 'false'}
                onMouseEnter={clearCloseTimer}
                onMouseLeave={() => scheduleClose()}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerCancel}
                onLostPointerCapture={handleLostPointerCapture}
                className={`annotation-bubble ${
                  canDelete ? 'annotation-bubble--deletable' : 'annotation-bubble--readonly'
                }`}
              >
                <div className="annotation-bubble-note">{note}</div>
                {canDelete ? (
                  <div className="annotation-bubble-hint">
                    {armed ? t('Release to delete') : t('Drag away to delete')}
                  </div>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
