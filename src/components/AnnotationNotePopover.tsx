import { useEffect, useRef, useState } from 'react';
import { MessageSquarePlus, Trash2 } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';

/**
 * Note editor for a text annotation. It lives outside the lesson selection
 * toolbar so it stays open even after the browser collapses the selection.
 */
export function AnnotationNotePopover({
  text,
  initialNote,
  existing,
  left,
  top,
  onSave,
  onRemove,
  onCancel,
}: {
  text: string;
  initialNote: string;
  existing: boolean;
  left: number;
  top: number;
  onSave: (note: string) => void;
  onRemove: () => void;
  onCancel: () => void;
}) {
  const { t } = useAppPreferences();
  const [note, setNote] = useState(initialNote);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const below = top < 250;
  const clampedLeft = Math.min(Math.max(left, 180), Math.max(180, window.innerWidth - 180));

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-label={t('Annotation')}
      style={{
        left: clampedLeft,
        top,
        transform: below ? 'translate(-50%, 12px)' : 'translate(-50%, calc(-100% - 12px))',
      }}
      className="fixed z-[60] w-[340px] max-w-[calc(100vw-24px)] rounded-2xl border border-[var(--line)] bg-[var(--surface-popover)] p-3.5 shadow-[var(--elev-3)]"
    >
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
        <MessageSquarePlus className="h-4 w-4 text-brand-300" strokeWidth={1.9} />
        {t('Annotation')}
      </div>
      <p className="mt-2 line-clamp-2 rounded-lg border border-[var(--line-subtle)] bg-[var(--surface-faint)] px-2.5 py-1.5 text-[12px] leading-5 text-slate-400">
        “{text}”
      </p>
      <textarea
        ref={textareaRef}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        rows={3}
        maxLength={500}
        placeholder={t('Write a note for future you…')}
        aria-label={t('Annotation note')}
        className="mt-2.5 w-full resize-y rounded-xl border border-[var(--line)] bg-[var(--surface-input)] px-3 py-2 text-[13px] leading-6 text-white outline-none transition placeholder:text-slate-600 focus:border-brand-400/60 focus:ring-2 focus:ring-brand-500/10"
      />
      <div className="mt-2.5 flex items-center justify-between gap-2">
        {existing ? (
          <button
            type="button"
            onClick={onRemove}
            className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-rose-300 transition hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t('Remove annotation')}
          </button>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCancel}
            className="focus-ring inline-flex h-8 items-center rounded-lg px-2.5 text-[11px] font-medium text-slate-400 transition hover:text-white"
          >
            {t('Cancel')}
          </button>
          <button
            type="button"
            onClick={() => onSave(note)}
            className="btn-primary focus-ring inline-flex h-8 items-center rounded-lg px-3 text-[11px] font-semibold text-white"
          >
            {t('Save annotation')}
          </button>
        </div>
      </div>
      <p className="mt-1.5 text-[10px] leading-4 text-slate-600">
        {t('The note appears as a superscript badge beside the text; hover to read it.')}
      </p>
    </div>
  );
}
