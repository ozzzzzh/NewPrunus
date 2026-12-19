import { useEffect, useRef } from 'react';
import { useAppPreferences } from '../context/AppContext';
import { cn } from '../lib/utils';
import type { KnowledgeNode, KnowledgeNodeRole } from '../types';
import { MarkdownLite } from './MarkdownLite';

const ROLE_LABEL: Record<KnowledgeNodeRole, string> = {
  root: 'Root',
  source: 'Excerpt',
  question: 'Question',
  answer: 'Answer',
  note: 'Note',
  summary: 'Summary',
};

const ASSISTANT_ROLES = new Set<KnowledgeNodeRole>(['answer', 'summary']);

/**
 * Linear reading mode for one branch: the whole ancestor chain is rendered as
 * a normal chat transcript (learner messages on the right, model replies on
 * the left), instead of filtering the canvas down to a few highlighted nodes.
 */
export function KnowledgeChainView({ nodes }: { nodes: KnowledgeNode[] }) {
  const { t } = useAppPreferences();
  const scrollRef = useRef<HTMLDivElement>(null);
  const messages = nodes.filter((node) => node.role !== 'root');
  const lastId = messages.length > 0 ? messages[messages.length - 1].id : '';

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [lastId, messages.length]);

  return (
    <div
      ref={scrollRef}
      role="log"
      aria-label={t('Branch conversation')}
      className="custom-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5"
    >
      {messages.length === 0 ? (
        <div className="flex h-full items-center justify-center px-6 text-center text-xs leading-5 text-slate-500">
          {t('No messages in this branch yet.')}
        </div>
      ) : (
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          {messages.map((node, index) => {
            const assistant = ASSISTANT_ROLES.has(node.role);
            const last = index === messages.length - 1;
            return (
              <div
                key={node.id}
                className={cn(
                  'flex min-w-0 flex-col gap-1.5',
                  assistant ? 'items-start' : 'items-end',
                )}
              >
                <span className="px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  {t(ROLE_LABEL[node.role])}
                </span>
                <div
                  className={cn(
                    'max-w-[90%] min-w-0 rounded-2xl border px-4 py-3 shadow-[var(--elev-1)]',
                    assistant
                      ? 'border-[var(--line-subtle)] bg-[var(--surface-card)] text-slate-300'
                      : 'border-brand-400/25 bg-brand-500/[0.08] text-slate-200',
                    last && 'border-brand-400/50 ring-2 ring-brand-400/20',
                  )}
                >
                  <MarkdownLite text={node.content} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
