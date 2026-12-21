import { useEffect, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { CornerDownRight, Highlighter, MessageSquarePlus, Sparkles, Sprout, X } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';
import type { LessonSelection } from '../hooks/useLessonSelection';
import { HIGHLIGHT_COLORS, highlightSwatch } from '../lib/highlightColors';
import { cn } from '../lib/utils';
import type { HighlightColor, LessonAnnotation } from '../types';

/**
 * Floating actions for the current text selection in the lesson article.
 * Buttons keep the selection alive via pointerdown preventDefault so clicking
 * an action never collapses what the learner highlighted. The highlighter
 * button opens a second-level palette to pick or clear a mark colour.
 */
export function LessonSelectionToolbar({
  selection,
  highlightColor,
  annotation,
  onAttachCurrent,
  onAttachRoot,
  onAsk,
  onHighlight,
  onAnnotate,
}: {
  selection: LessonSelection;
  /** Colour of the selected text if it is already highlighted, otherwise null. */
  highlightColor: HighlightColor | null;
  /** Existing annotation for the selected text, if any. */
  annotation: LessonAnnotation | null;
  onAttachCurrent: () => void;
  onAttachRoot: () => void;
  onAsk: () => void;
  /** Applies a colour; null removes the highlight. Passing the current colour toggles it off. */
  onHighlight: (color: HighlightColor | null) => void;
  onAnnotate: () => void;
}) {
  const { t } = useAppPreferences();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    setPaletteOpen(false);
  }, [selection.text]);

  const preventSelectionLoss = (event: ReactPointerEvent | ReactMouseEvent) => {
    event.preventDefault();
  };

  const paletteBelow = selection.top < 160;

  return (
    <div
      role="toolbar"
      aria-label={t('Selection actions')}
      style={{ left: selection.left, top: selection.top }}
      className="fixed z-50 flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface-popover)] p-1.5 shadow-[var(--elev-2)]"
    >
      <button
        type="button"
        onPointerDown={preventSelectionLoss}
        onMouseDown={preventSelectionLoss}
        onClick={onAttachCurrent}
        aria-label={t('Add under current node')}
        title={t('Add under current node')}
        className="focus-ring grid h-10 w-10 place-items-center rounded-lg text-slate-400 transition hover:bg-[var(--surface-hover)] hover:text-slate-100"
      >
        <CornerDownRight className="h-4 w-4" strokeWidth={1.9} />
      </button>
      <button
        type="button"
        onPointerDown={preventSelectionLoss}
        onMouseDown={preventSelectionLoss}
        onClick={onAttachRoot}
        aria-label={t('Add under course root')}
        title={t('Add under course root')}
        className="focus-ring grid h-10 w-10 place-items-center rounded-lg text-slate-400 transition hover:bg-[var(--surface-hover)] hover:text-slate-100"
      >
        <Sprout className="h-4 w-4" strokeWidth={1.9} />
      </button>
      <span className="mx-0.5 h-5 w-px bg-[var(--surface-active)]" aria-hidden="true" />
      <button
        type="button"
        onPointerDown={preventSelectionLoss}
        onMouseDown={preventSelectionLoss}
        onClick={onAsk}
        aria-label={t('Ask AI')}
        title={t('Ask AI')}
        className="focus-ring grid h-10 w-10 place-items-center rounded-lg text-slate-400 transition hover:bg-[var(--surface-hover)] hover:text-slate-100"
      >
        <Sparkles className="h-4 w-4" strokeWidth={1.9} />
      </button>
      <span className="mx-0.5 h-5 w-px bg-[var(--surface-active)]" aria-hidden="true" />
      <button
        type="button"
        onPointerDown={preventSelectionLoss}
        onMouseDown={preventSelectionLoss}
        onClick={() => setPaletteOpen((open) => !open)}
        aria-label={t('Highlight')}
        title={t('Highlight')}
        aria-haspopup="menu"
        aria-expanded={paletteOpen}
        aria-pressed={paletteOpen}
        className={cn(
          'focus-ring relative grid h-10 w-10 place-items-center rounded-lg transition hover:bg-[var(--surface-hover)] hover:text-slate-100',
          paletteOpen ? 'bg-[var(--surface-hover)] text-slate-100' : 'text-slate-400',
        )}
      >
        <Highlighter className="h-4 w-4" strokeWidth={1.9} />
        {highlightColor ? (
          <span
            aria-hidden="true"
            className="absolute bottom-1.5 right-1.5 h-2 w-2 rounded-full ring-2 ring-[var(--surface-popover)]"
            style={{ background: highlightSwatch(highlightColor) }}
          />
        ) : null}
      </button>

      <button
        type="button"
        onPointerDown={preventSelectionLoss}
        onMouseDown={preventSelectionLoss}
        onClick={onAnnotate}
        aria-label={t('Annotate')}
        title={t('Annotate')}
        aria-haspopup="dialog"
        className="focus-ring relative grid h-10 w-10 place-items-center rounded-lg text-slate-400 transition hover:bg-[var(--surface-hover)] hover:text-slate-100"
      >
        <MessageSquarePlus className="h-4 w-4" strokeWidth={1.9} />
        {annotation ? (
          <span
            aria-hidden="true"
            className="absolute bottom-1.5 right-1.5 h-2 w-2 rounded-full bg-brand-300 ring-2 ring-[var(--surface-popover)]"
          />
        ) : null}
      </button>

      {paletteOpen ? (
        <div
          role="menu"
          aria-label={t('Highlight colors')}
          onPointerDown={preventSelectionLoss}
          onMouseDown={preventSelectionLoss}
          className={cn(
            'absolute left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface-popover)] p-1.5 shadow-[var(--elev-2)]',
            paletteBelow ? 'top-full mt-2' : 'bottom-full mb-2',
          )}
        >
          {HIGHLIGHT_COLORS.map((option) => {
            const active = highlightColor === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                aria-label={t(option.label)}
                title={t(option.label)}
                onPointerDown={preventSelectionLoss}
                onMouseDown={preventSelectionLoss}
                onClick={() => {
                  setPaletteOpen(false);
                  onHighlight(option.id);
                }}
                className={cn(
                  'focus-ring grid h-8 w-8 place-items-center rounded-full border transition',
                  active
                    ? 'border-brand-400 ring-2 ring-brand-400/30'
                    : 'border-transparent hover:bg-[var(--surface-hover)]',
                )}
              >
                <span
                  aria-hidden="true"
                  className="h-4 w-4 rounded-full"
                  style={{ background: option.swatch }}
                />
              </button>
            );
          })}
          {highlightColor ? (
            <>
              <span className="mx-0.5 h-4 w-px bg-[var(--surface-active)]" aria-hidden="true" />
              <button
                type="button"
                role="menuitem"
                aria-label={t('Remove highlight')}
                title={t('Remove highlight')}
                onPointerDown={preventSelectionLoss}
                onMouseDown={preventSelectionLoss}
                onClick={() => {
                  setPaletteOpen(false);
                  onHighlight(null);
                }}
                className="focus-ring grid h-8 w-8 place-items-center rounded-full text-slate-400 transition hover:bg-[var(--surface-hover)] hover:text-slate-100"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
