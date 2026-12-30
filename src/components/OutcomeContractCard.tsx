import { CheckCircle2, Target } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';
import { cn } from '../lib/utils';
import type { OutcomeContract } from '../types';

export function OutcomeContractCard({
  contract,
  className,
  defaultOpen = true,
}: {
  contract: OutcomeContract;
  className?: string;
  defaultOpen?: boolean;
}) {
  const { t } = useAppPreferences();
  return (
    <details
      open={defaultOpen}
      className={cn(
        'group rounded-2xl border border-[var(--line)] bg-[var(--surface-faint)] px-4 py-3 text-sm',
        className,
      )}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-semibold text-slate-300 [&::-webkit-details-marker]:hidden">
        <Target className="h-4 w-4 shrink-0 text-brand-300" strokeWidth={1.9} />
        <span>{t('Learning contract')}</span>
        <span className="min-w-0 flex-1 truncate text-[11px] font-normal text-slate-500">
          {contract.outcomeStatement}
        </span>
        {contract.engine === 'local' ? (
          <span className="hidden shrink-0 rounded-full border border-[var(--line)] px-2 py-0.5 text-[10px] font-medium text-slate-500 sm:inline">
            {t('Local template draft')}
          </span>
        ) : null}
      </summary>
      <div className="mt-3 space-y-3 border-t border-[var(--line-subtle)] pt-3 text-[13px] leading-6 text-slate-300">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            {t('You will be able to')}
          </p>
          <p className="mt-1 text-slate-100">{contract.outcomeStatement}</p>
        </div>
        {contract.deliverables.length > 0 ? (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {t('Deliverables')}
            </p>
            <ul className="mt-1 space-y-1">
              {contract.deliverables.map((item) => (
                <li key={item} className="flex gap-2">
                  <CheckCircle2 className="mt-1 h-3.5 w-3.5 shrink-0 text-brand-300" strokeWidth={2} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {contract.criteria.length > 0 ? (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {t('Acceptance criteria')}
            </p>
            <ul className="mt-1 space-y-1.5">
              {contract.criteria.map((criterion) => (
                <li key={criterion.id} className="rounded-lg border border-[var(--line-subtle)] bg-[var(--surface-inset)] px-3 py-2">
                  <span className="text-slate-200">{criterion.text}</span>
                  {criterion.evidence ? (
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      {t('Evidence')}: {criterion.evidence}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {contract.capstone.title ? (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {t('Capstone')}
            </p>
            <p className="mt-1 font-medium text-slate-200">{contract.capstone.title}</p>
            {contract.capstone.description ? (
              <p className="mt-0.5 text-slate-400">{contract.capstone.description}</p>
            ) : null}
            {contract.capstone.deliverables.length > 0 ? (
              <p className="mt-1 text-[12px] text-slate-500">
                {contract.capstone.deliverables.join(' · ')}
              </p>
            ) : null}
          </div>
        ) : null}
        {contract.excluded.length > 0 ? (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {t('Out of scope')}
            </p>
            <p className="mt-1 text-slate-400">{contract.excluded.join(' / ')}</p>
          </div>
        ) : null}
        {contract.assumptions.length > 0 ? (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {t('Assumptions')}
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12px] text-slate-500">
              {contract.assumptions.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </details>
  );
}
