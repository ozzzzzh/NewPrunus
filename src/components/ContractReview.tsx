import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  FileText,
  FileUp,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';
import { analyzeMaterialsWithLlm, describeLlmError, extractUrlMaterial } from '../engine/llm';
import { saveMaterialDoc } from '../lib/materialStore';
import {
  MAX_MATERIALS,
  createMaterialDoc,
  extractPdfMaterial,
  readTextMaterial,
  toMaterialExcerpts,
} from '../lib/materials';
import { cn } from '../lib/utils';
import type {
  MaterialAnalysis,
  MaterialDoc,
  OutcomeContract,
  OutcomeCriterion,
  UiLanguage,
} from '../types';

function splitLines(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function linesToText(lines: string[]): string {
  return lines.join('\n');
}

const KIND_LABEL: Record<MaterialDoc['kind'], string> = {
  text: 'Text',
  url: 'Link',
  pdf: 'PDF',
};

export function ContractReview({
  topic,
  language,
  emphasis = 'primary',
  llmConfigured,
  contracts,
  selectedIndex,
  draft,
  onSelectIndex,
  onChange,
  onBack,
  onRegenerate,
  regenerating,
  confirming,
  onConfirm,
  error,
  materials,
  onMaterialsChange,
}: {
  topic: string;
  language: UiLanguage;
  emphasis?: 'primary' | 'secondary';
  llmConfigured: boolean;
  contracts: OutcomeContract[];
  selectedIndex: number;
  draft: OutcomeContract;
  onSelectIndex: (index: number) => void;
  onChange: (next: OutcomeContract) => void;
  onBack: () => void;
  onRegenerate: () => void;
  regenerating: boolean;
  confirming: boolean;
  onConfirm: () => void;
  error: string | null;
  materials: MaterialDoc[];
  onMaterialsChange: (docs: MaterialDoc[]) => void;
}) {
  const { t } = useAppPreferences();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [panel, setPanel] = useState<'none' | 'text' | 'url'>('none');
  const [textTitle, setTextTitle] = useState('');
  const [textValue, setTextValue] = useState('');
  const [urlValue, setUrlValue] = useState('');
  const [materialBusy, setMaterialBusy] = useState(false);
  const [analysis, setAnalysis] = useState<MaterialAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [materialError, setMaterialError] = useState<string | null>(null);

  const busy = regenerating || confirming || materialBusy;
  const update = (patch: Partial<OutcomeContract>) => onChange({ ...draft, ...patch });

  const updateCriterion = (id: string, patch: Partial<OutcomeCriterion>) => {
    update({
      criteria: draft.criteria.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    });
  };

  const addCriterion = () => {
    if (draft.criteria.length >= 5) return;
    update({
      criteria: [
        ...draft.criteria,
        { id: `c${Date.now().toString(36)}`, text: '', evidence: '' },
      ],
    });
  };

  const removeCriterion = (id: string) => {
    update({ criteria: draft.criteria.filter((entry) => entry.id !== id) });
  };

  const runAnalysis = async (docs: MaterialDoc[], contract: OutcomeContract) => {
    if (analyzing) return;
    if (docs.length === 0) {
      setAnalysis(null);
      return;
    }
    if (!llmConfigured) {
      setAnalysis(null);
      return;
    }
    setAnalyzing(true);
    setMaterialError(null);
    try {
      const query = [
        topic,
        contract.outcomeStatement,
        ...contract.criteria.map((c) => c.text),
        ...contract.excluded,
      ].join(' ');
      const excerpts = toMaterialExcerpts(docs, query);
      const result = await analyzeMaterialsWithLlm({
        topic,
        language,
        contract,
        materials: excerpts,
      });
      setAnalysis(result);
    } catch (caught) {
      setMaterialError(describeLlmError(caught, language));
    } finally {
      setAnalyzing(false);
    }
  };

  const addMaterial = async (doc: MaterialDoc) => {
    if (materials.length >= MAX_MATERIALS) {
      setMaterialError(t('You can add up to 3 reference materials.'));
      return;
    }
    await saveMaterialDoc(doc);
    const next = [...materials, doc];
    onMaterialsChange(next);
    setPanel('none');
    setTextTitle('');
    setTextValue('');
    setUrlValue('');
    setMaterialError(null);
    await runAnalysis(next, draft);
  };

  const handleTextFile = async (file: File | undefined) => {
    if (!file) return;
    setMaterialBusy(true);
    setMaterialError(null);
    try {
      const doc = await readTextMaterial(file);
      await addMaterial(doc);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Could not read that file.';
      setMaterialError(t(message));
    } finally {
      setMaterialBusy(false);
    }
  };

  const handlePasteText = async () => {
    if (!textValue.trim()) {
      setMaterialError(t('Paste some text first.'));
      return;
    }
    setMaterialBusy(true);
    setMaterialError(null);
    try {
      const doc = createMaterialDoc({
        kind: 'text',
        title: textTitle.trim() || t('Pasted notes'),
        text: textValue,
      });
      if (doc.chunks.length === 0) throw new Error('That text has no readable content.');
      await addMaterial(doc);
    } catch (caught) {
      setMaterialError(t(caught instanceof Error ? caught.message : 'Could not read that material.'));
    } finally {
      setMaterialBusy(false);
    }
  };

  const handleUrl = async () => {
    const value = urlValue.trim();
    if (!value) {
      setMaterialError(t('Enter a link first.'));
      return;
    }
    setMaterialBusy(true);
    setMaterialError(null);
    try {
      const extracted = await extractUrlMaterial(value);
      const doc = createMaterialDoc({
        kind: 'url',
        title: extracted.title,
        sourceUrl: extracted.url,
        text: extracted.text,
      });
      if (doc.chunks.length === 0) throw new Error('That page had no readable text.');
      await addMaterial(doc);
    } catch (caught) {
      setMaterialError(describeLlmError(caught, language));
    } finally {
      setMaterialBusy(false);
    }
  };

  const removeMaterial = (id: string) => {
    const next = materials.filter((entry) => entry.id !== id);
    onMaterialsChange(next);
    setAnalysis(null);
    if (next.length > 0 && llmConfigured) void runAnalysis(next, draft);
  };

  return (
    <div className="mt-5 border-t border-[var(--line)] pt-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-300">
            {t('Review the learning contract')}
          </p>
          <h3 className="mt-1 font-display text-lg font-bold tracking-tight text-white">
            {topic}
          </h3>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">
            {t('This is an AI draft. Edit the goal, deliverables, criteria or scope before the course is generated. Assumptions stay visible below.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {contracts.length > 1 ? (
            <div
              role="tablist"
              aria-label={t('Contract depth')}
              className="flex items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] p-1"
            >
              {contracts.map((contract, index) => (
                <button
                  key={contract.intensity}
                  type="button"
                  role="tab"
                  aria-selected={index === selectedIndex}
                  disabled={busy}
                  onClick={() => onSelectIndex(index)}
                  className={cn(
                    'focus-ring rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition disabled:opacity-50',
                    index === selectedIndex
                      ? 'tab-active shadow-sm'
                      : 'text-slate-400 hover:text-white',
                  )}
                >
                  {contract.intensity === 'minimal' ? t('Minimal') : t('Standard')}
                </button>
              ))}
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => void runAnalysis(materials, draft)}
            aria-busy={analyzing}
            className={cn(
              'focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-faint)] px-2.5 text-[11px] font-medium text-slate-300 transition hover:bg-[var(--surface-hover)] hover:text-white',
              analyzing && 'opacity-70',
            )}
          >
            {analyzing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.9} />
            )}
            {t('Analyze materials')}
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)]">
        <div className="space-y-3.5">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-300">
              {t('You will be able to')}
            </span>
            <textarea
              value={draft.outcomeStatement}
              onChange={(event) => update({ outcomeStatement: event.target.value })}
              disabled={busy}
              rows={2}
              className="w-full resize-y rounded-xl border border-[var(--line)] bg-[var(--surface-input)] px-3 py-2 text-[13px] leading-6 text-white outline-none transition focus:border-brand-400/60 focus:ring-2 focus:ring-brand-500/10 disabled:opacity-60"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-300">
              {t('Deliverables')}
            </span>
            <textarea
              value={linesToText(draft.deliverables)}
              onChange={(event) => update({ deliverables: splitLines(event.target.value) })}
              disabled={busy}
              rows={2}
              className="w-full resize-y rounded-xl border border-[var(--line)] bg-[var(--surface-input)] px-3 py-2 text-[13px] leading-6 text-white outline-none transition focus:border-brand-400/60 focus:ring-2 focus:ring-brand-500/10 disabled:opacity-60"
            />
            <span className="mt-1 block text-[10px] text-slate-500">
              {t('One deliverable per line')}
            </span>
          </label>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">{t('Acceptance criteria')}</span>
              <button
                type="button"
                onClick={addCriterion}
                disabled={busy || draft.criteria.length >= 5}
                className="focus-ring inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-slate-400 transition hover:text-white disabled:cursor-default disabled:opacity-40"
              >
                <Plus className="h-3 w-3" />
                {t('Add criterion')}
              </button>
            </div>
            <div className="space-y-2">
              {draft.criteria.map((criterion, index) => (
                <div
                  key={criterion.id}
                  className="rounded-xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] p-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                      {t('Criterion {number}', { number: index + 1 })}
                    </span>
                    {draft.criteria.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => removeCriterion(criterion.id)}
                        disabled={busy}
                        aria-label={t('Remove criterion')}
                        title={t('Remove criterion')}
                        className="focus-ring grid h-6 w-6 place-items-center rounded-md text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <input
                    value={criterion.text}
                    onChange={(event) => updateCriterion(criterion.id, { text: event.target.value })}
                    disabled={busy}
                    placeholder={t('Observable capability')}
                    className="mt-1.5 h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-input)] px-2 text-[12px] text-white outline-none placeholder:text-slate-600 focus:border-brand-400/60"
                  />
                  <input
                    value={criterion.evidence}
                    onChange={(event) => updateCriterion(criterion.id, { evidence: event.target.value })}
                    disabled={busy}
                    placeholder={t('What proves it')}
                    className="mt-1.5 h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-input)] px-2 text-[12px] text-white outline-none placeholder:text-slate-600 focus:border-brand-400/60"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">
                {t('Out of scope')}
              </span>
              <textarea
                value={linesToText(draft.excluded)}
                onChange={(event) => update({ excluded: splitLines(event.target.value) })}
                disabled={busy}
                rows={2}
                className="w-full resize-y rounded-xl border border-[var(--line)] bg-[var(--surface-input)] px-3 py-2 text-[13px] leading-6 text-white outline-none transition focus:border-brand-400/60 focus:ring-2 focus:ring-brand-500/10 disabled:opacity-60"
              />
            </label>
            <div className="rounded-xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] px-3 py-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                {t('Capstone')}
              </p>
              <input
                value={draft.capstone.title}
                onChange={(event) =>
                  update({ capstone: { ...draft.capstone, title: event.target.value } })
                }
                disabled={busy}
                className="mt-1.5 h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-input)] px-2 text-[12px] text-white outline-none focus:border-brand-400/60"
              />
              <p className="mt-1.5 text-[11px] leading-5 text-slate-500">
                {draft.capstone.description}
              </p>
            </div>
          </div>

          {draft.assumptions.length > 0 ? (
            <div className="rounded-xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] px-3 py-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                {t('Assumptions')}
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] leading-5 text-slate-500">
                {draft.assumptions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="min-w-0">
          <div className="rounded-2xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-300">
                {t('Reference materials (optional)')}
              </p>
              <span className="text-[10px] text-slate-500">
                {materials.length}/{MAX_MATERIALS}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">
              {t('Add a job description, syllabus, notes or link. Materials stay in this browser; only excerpts are sent when generating.')}
            </p>

            {materials.length > 0 ? (
              <ul className="mt-3 space-y-1.5">
                {materials.map((material) => (
                  <li
                    key={material.id}
                    className="flex items-center gap-2 rounded-lg border border-[var(--line-subtle)] bg-[var(--surface-inset)] px-2.5 py-1.5 text-[11px]"
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span className="min-w-0 flex-1 truncate text-slate-300" title={material.title}>
                      {material.title}
                    </span>
                    <span className="shrink-0 text-slate-600">
                      {t(KIND_LABEL[material.kind])} · {Math.max(1, Math.round(material.chars / 1000))}k
                    </span>
                    <button
                      type="button"
                      onClick={() => removeMaterial(material.id)}
                      disabled={busy}
                      aria-label={t('Remove material')}
                      title={t('Remove material')}
                      className="focus-ring grid h-6 w-6 shrink-0 place-items-center rounded-md text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="mt-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPanel(panel === 'text' ? 'none' : 'text')}
                disabled={busy || materials.length >= MAX_MATERIALS}
                className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-popover)] px-2.5 text-[11px] font-medium text-slate-300 transition hover:bg-[var(--surface-hover)] disabled:cursor-default disabled:opacity-40"
              >
                <FileText className="h-3.5 w-3.5" />
                {t('Paste text')}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy || materials.length >= MAX_MATERIALS}
                className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-popover)] px-2.5 text-[11px] font-medium text-slate-300 transition hover:bg-[var(--surface-hover)] disabled:cursor-default disabled:opacity-40"
              >
                <FileUp className="h-3.5 w-3.5" />
                {t('Upload file')}
              </button>
              <button
                type="button"
                onClick={() => setPanel(panel === 'url' ? 'none' : 'url')}
                disabled={busy || materials.length >= MAX_MATERIALS}
                className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-popover)] px-2.5 text-[11px] font-medium text-slate-300 transition hover:bg-[var(--surface-hover)] disabled:cursor-default disabled:opacity-40"
              >
                <Link2 className="h-3.5 w-3.5" />
                {t('Add link')}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,text/plain,text/markdown,application/pdf"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file?.name.toLowerCase().endsWith('.pdf')) {
                    setMaterialBusy(true);
                    setMaterialError(null);
                    void extractPdfMaterial(file)
                      .then((doc) => addMaterial(doc))
                      .catch((caught) =>
                        setMaterialError(
                          t(caught instanceof Error ? caught.message : 'Could not read that PDF.'),
                        ),
                      )
                      .finally(() => setMaterialBusy(false));
                  } else {
                    void handleTextFile(file);
                  }
                }}
              />
            </div>
            <p className="mt-2 text-[10px] leading-4 text-slate-600">
              {t('Supports .txt, .md, text-based PDF (no OCR), or a URL. Up to 3 materials.')}
            </p>

            {panel === 'text' ? (
              <div className="mt-3 space-y-2">
                <input
                  value={textTitle}
                  onChange={(event) => setTextTitle(event.target.value)}
                  placeholder={t('Title (optional)')}
                  className="h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface-input)] px-2.5 text-[12px] text-white outline-none placeholder:text-slate-600 focus:border-brand-400/60"
                />
                <textarea
                  value={textValue}
                  onChange={(event) => setTextValue(event.target.value)}
                  rows={4}
                  placeholder={t('Paste notes, a syllabus, or a job description…')}
                  className="w-full resize-y rounded-lg border border-[var(--line)] bg-[var(--surface-input)] px-2.5 py-2 text-[12px] leading-5 text-white outline-none placeholder:text-slate-600 focus:border-brand-400/60"
                />
                <button
                  type="button"
                  onClick={() => void handlePasteText()}
                  disabled={busy}
                  className="btn-secondary focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold disabled:opacity-50"
                >
                  {materialBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  {t('Add material')}
                </button>
              </div>
            ) : null}

            {panel === 'url' ? (
              <div className="mt-3 flex gap-2">
                <input
                  type="url"
                  value={urlValue}
                  onChange={(event) => setUrlValue(event.target.value)}
                  placeholder="https://example.com/article"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface-input)] px-2.5 text-[12px] text-white outline-none placeholder:text-slate-600 focus:border-brand-400/60"
                />
                <button
                  type="button"
                  onClick={() => void handleUrl()}
                  disabled={busy}
                  className="btn-secondary focus-ring inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold disabled:opacity-50"
                >
                  {materialBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  {t('Add material')}
                </button>
              </div>
            ) : null}

            {materialError ? (
              <p role="alert" className="mt-2 text-[11px] leading-5 text-rose-300">
                {materialError}
              </p>
            ) : null}
            {!llmConfigured && materials.length > 0 ? (
              <p className="mt-2 text-[11px] leading-5 text-amber-200/80">
                {t('An external AI model is needed to analyze material coverage. You can still continue; materials will be attached as context.')}
              </p>
            ) : null}
          </div>

          {analyzing ? (
            <p className="mt-3 flex items-center gap-2 text-[11px] text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t('Reading the materials against your criteria…')}
            </p>
          ) : null}

          {analysis ? (
            <div className="mt-3 rounded-2xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] p-3 text-[11px] leading-5">
              <p className="text-xs font-medium text-slate-300">{t('Coverage against your criteria')}</p>
              <ul className="mt-2 space-y-1.5">
                {analysis.coverage.map((item) => (
                  <li key={item.criterionId} className="flex gap-2">
                    <span
                      className={cn(
                        'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border text-[9px]',
                        item.covered === 'yes'
                          ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                          : item.covered === 'partial'
                            ? 'border-amber-400/30 bg-amber-500/10 text-amber-300'
                            : 'border-rose-400/30 bg-rose-500/10 text-rose-300',
                      )}
                    >
                      {item.covered === 'yes' ? <Check className="h-2.5 w-2.5" /> : item.covered === 'partial' ? '~' : <X className="h-2.5 w-2.5" />}
                    </span>
                    <span className="min-w-0 flex-1 text-slate-300">
                      {item.criterion}
                      <span className="block text-[10px] text-slate-500">
                        {item.covered === 'yes'
                          ? t('Covered')
                          : item.covered === 'partial'
                            ? t('Partially covered')
                            : t('Not covered')}
                        {item.evidence ? ` — ${item.evidence}` : ''}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              {analysis.gaps.length > 0 ? (
                <p className="mt-2 text-amber-200/80">
                  {t('Gaps')}: {analysis.gaps.join('; ')}
                </p>
              ) : null}
              {analysis.conflicts.length > 0 ? (
                <p className="mt-1 text-rose-200/80">
                  {t('Conflicts')}: {analysis.conflicts.join('; ')}
                </p>
              ) : null}
              {analysis.objectives.length > 0 ? (
                <p className="mt-2 text-slate-500">
                  {t('What the materials cover')}: {analysis.objectives.join('; ')}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {error ? (
        <p role="alert" className="mt-4 text-xs leading-5 text-rose-300">
          {error}
        </p>
      ) : null}

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          disabled={busy}
          className="focus-ring inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium text-slate-400 transition hover:bg-[var(--surface-subtle)] hover:text-white disabled:opacity-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t('Back to goal')}
        </button>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => {
              if (busy) return;
              onRegenerate();
            }}
            aria-busy={regenerating}
            className="focus-ring inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-4 text-xs font-medium text-slate-300 transition hover:bg-[var(--surface-hover)]"
          >
            {regenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.9} />
            )}
            {t('Try another draft')}
          </button>
          <button
            type="button"
            onClick={() => {
              if (busy || !draft.outcomeStatement.trim() || draft.criteria.every((c) => !c.text.trim())) {
                return;
              }
              onConfirm();
            }}
            aria-busy={confirming}
            className={cn(
              'focus-ring inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold',
              emphasis === 'primary' ? 'btn-primary text-white' : 'btn-secondary text-slate-100',
            )}
          >
            {confirming ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {t('Confirm and generate')}
          </button>
        </div>
      </div>
    </div>
  );
}
