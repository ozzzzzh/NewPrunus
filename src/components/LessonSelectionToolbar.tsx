import { CornerDownRight, Highlighter, Sparkles, Sprout } from 'lucide-react';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useAppPreferences } from '../context/AppContext';
import type { LessonSelection } from '../hooks/useLessonSelection';

/**
 * Floating actions for the current text selection in the lesson article.
 * Buttons keep the selection alive via pointerdown preventDefault so clicking
 * an action never collapses what the learner highlighted.
 */
export function LessonSelectionToolbar({
  selection,
  highlighted,
  onAttachCurrent,
  onAttachRoot,
  onAsk,
  onToggleHighlight,
}: {
  selection: LessonSelection;
  highlighted: boolean;
  onAttachCurrent: () => void;
  onAttachRoot: () => void;
  onAsk: () => void;
  onToggleHighlight: () => void;
}) {
  const { t } = useAppPreferences();

  const preventSelectionLoss = (event: ReactPointerEvent | ReactMouseEvent) => {
    event.preventDefault();
  };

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
        onClick={onToggleHighlight}
        aria-label={highlighted ? t('Remove highlight') : t('Highlight')}
        title={highlighted ? t('Remove highlight') : t('Highlight')}
        aria-pressed={highlighted}
        className="focus-ring grid h-10 w-10 place-items-center rounded-lg text-slate-400 transition hover:bg-[var(--surface-hover)] hover:text-slate-100"
      >
        <Highlighter className="h-4 w-4" strokeWidth={1.9} />
      </button>
    </div>
  );
}
