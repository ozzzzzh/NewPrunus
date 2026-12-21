import { useEffect, useState } from 'react';
import { Check, Copy, Globe2, Loader2, X } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';
import {
  getOwnerAccess,
  publishCoursePath,
  removeOwnerAccess,
  saveOwnerAccess,
  unpublishCommunityPath,
  updateCommunityPath,
  type OwnerAccess,
} from '../lib/community';
import { describeLlmError } from '../engine/llm';
import type { CourseItem } from '../types';

export function SharePathDialog({
  item,
  onClose,
  onPublished,
  onUnpublished,
}: {
  item: CourseItem;
  onClose: () => void;
  onPublished: (communityId: string, version: number, authorName?: string) => void;
  onUnpublished: () => void;
}) {
  const { t, language } = useAppPreferences();
  const [authorName, setAuthorName] = useState(item.community?.authorName ?? '');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [access, setAccess] = useState<OwnerAccess | null>(() => getOwnerAccess(item.id));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  const link = access ? `${window.location.origin}/community/${access.communityId}` : '';
  const contract = item.outcomeContract;
  const lessonCount = item.modules.reduce((sum, mod) => sum + mod.lessons.length, 0);

  const copyLink = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(t('Could not copy the link.'));
    }
  };

  const publish = async () => {
    if (busy) return;
    if (!agreed) {
      setError(t('Please confirm you have the right to share this path.'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await publishCoursePath(item, authorName);
      const next: OwnerAccess = {
        communityId: result.id,
        token: result.ownerToken,
        version: result.version,
      };
      saveOwnerAccess(item.id, next);
      setAccess(next);
      onPublished(result.id, result.version, authorName.trim() || undefined);
    } catch (caught) {
      setError(describeLlmError(caught, language));
    } finally {
      setBusy(false);
    }
  };

  const update = async () => {
    if (!access || busy) return;
    setBusy(true);
    setError(null);
    try {
      const summary = await updateCommunityPath(access.communityId, access.token, item, authorName);
      const next = { ...access, version: summary.version };
      saveOwnerAccess(item.id, next);
      setAccess(next);
      onPublished(access.communityId, summary.version, authorName.trim() || undefined);
    } catch (caught) {
      setError(describeLlmError(caught, language));
    } finally {
      setBusy(false);
    }
  };

  const unpublish = async () => {
    if (!access || busy) return;
    setBusy(true);
    setError(null);
    try {
      await unpublishCommunityPath(access.communityId, access.token);
      removeOwnerAccess(item.id);
      setAccess(null);
      onUnpublished();
    } catch (caught) {
      setError(describeLlmError(caught, language));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('Share this path')}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--surface-popover)] p-5 shadow-[var(--elev-3)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-300">
              {t('Shared path library')}
            </p>
            <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-white">
              {t('Share this path')}
            </h2>
            <p className="mt-1.5 text-xs leading-5 text-slate-500">
              {t('Other learners can reuse your learning contract, course outline and acceptance criteria.')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={t('Close')}
            className="focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-[var(--surface-subtle)] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {access ? (
          <div className="mt-4 space-y-3">
            <p className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] px-3 py-2.5 text-xs text-emerald-200">
              <Globe2 className="h-4 w-4 shrink-0" />
              {t('Published as version {version}', { version: access.version })}
            </p>
            <div>
              <p className="text-[11px] font-medium text-slate-400">{t('Public link')}</p>
              <div className="mt-1.5 flex gap-2">
                <input
                  readOnly
                  value={link}
                  aria-label={t('Public link')}
                  className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface-input)] px-2.5 text-xs text-slate-300"
                />
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  className="focus-ring inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-faint)] px-3 text-xs font-medium text-slate-300 transition hover:text-white"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? t('Copied') : t('Copy link')}
                </button>
              </div>
            </div>
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-slate-400">
                {t('Author name (optional)')}
              </span>
              <input
                value={authorName}
                onChange={(event) => setAuthorName(event.target.value)}
                maxLength={60}
                className="h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-input)] px-2.5 text-xs text-white outline-none focus:border-brand-400/60"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => void unpublish()}
                disabled={busy}
                className="focus-ring inline-flex h-9 items-center rounded-lg px-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-50"
              >
                {t('Unpublish')}
              </button>
              <button
                type="button"
                onClick={() => void update()}
                disabled={busy}
                className="btn-primary focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {t('Update shared version')}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] p-3 text-xs leading-5 text-slate-400">
              <p className="font-medium text-slate-300">{t('What will be shared')}</p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                <li>{t('Learning contract and acceptance criteria')}</li>
                <li>
                  {t('Course outline and content ({modules} modules, {lessons} lessons)', {
                    modules: item.modules.length,
                    lessons: lessonCount,
                  })}
                </li>
                <li>{t('Source citation metadata only')}</li>
              </ul>
              <p className="mt-2 text-[11px] text-slate-500">
                {t('Personal progress, highlights, knowledge tree and uploaded files stay private.')}
              </p>
              {contract ? (
                <p className="mt-2 border-t border-[var(--line-subtle)] pt-2 text-[11px] text-slate-500">
                  {t('Outcome')}: {contract.outcomeStatement}
                </p>
              ) : (
                <p className="mt-2 text-[11px] text-amber-200/80">
                  {t('This course has no learning contract yet. Regenerate it with a plan to enable sharing.')}
                </p>
              )}
            </div>
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-slate-400">
                {t('Author name (optional)')}
              </span>
              <input
                value={authorName}
                onChange={(event) => setAuthorName(event.target.value)}
                maxLength={60}
                className="h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-input)] px-2.5 text-xs text-white outline-none focus:border-brand-400/60"
              />
            </label>
            <label className="flex items-start gap-2 text-xs leading-5 text-slate-400">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(event) => setAgreed(event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--color-brand-500)]"
              />
              <span>{t('I have the right to share this content and agree to make it publicly reusable.')}</span>
            </label>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="focus-ring inline-flex h-9 items-center rounded-lg px-3 text-xs font-medium text-slate-400 transition hover:text-white disabled:opacity-50"
              >
                {t('Cancel')}
              </button>
              <button
                type="button"
                onClick={() => void publish()}
                disabled={busy || !agreed || !contract}
                className="btn-primary focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe2 className="h-3.5 w-3.5" />}
                {t('Publish to shared library')}
              </button>
            </div>
          </div>
        )}
        {error ? (
          <p role="alert" className="mt-3 text-xs leading-5 text-rose-300">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
