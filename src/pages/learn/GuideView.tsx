import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Lightbulb,
  Loader2,
  RefreshCw,
  Sparkles,
  Target,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { ProgressRing } from '../../components/Progress';
import { RichText } from '../../components/RichText';
import { useApp } from '../../context/AppContext';
import {
  describeLlmError,
  generateGuideSectionDetail,
} from '../../engine/llm';
import { cn, isSectionLoaded } from '../../lib/utils';
import type { CalloutTone, GuideItem } from '../../types';

const CALLOUT_STYLES: Record<
  CalloutTone,
  { box: string; title: string; icon: string; Icon: LucideIcon }
> = {
  tip: {
    box: 'border-brand-400/20 bg-brand-500/[0.07]',
    title: 'text-brand-100',
    icon: 'text-brand-300',
    Icon: Lightbulb,
  },
  insight: {
    box: 'border-sky-400/20 bg-sky-500/[0.06]',
    title: 'text-sky-100',
    icon: 'text-sky-300',
    Icon: Sparkles,
  },
  warning: {
    box: 'border-amber-400/20 bg-amber-500/[0.06]',
    title: 'text-amber-100',
    icon: 'text-amber-300',
    Icon: AlertTriangle,
  },
};

export function GuideView({ item }: { item: GuideItem }) {
  const { toggleUnit, updateItem, language, t } = useApp();
  const doneSet = new Set(item.progress.readSectionIds);
  const total = item.sections.length;
  const readCount = item.sections.filter((section) => doneSet.has(section.id)).length;
  const progress = total === 0 ? 0 : Math.round((readCount / total) * 100);
  const complete = total > 0 && readCount === total;
  const nextSection = item.sections.find((section) => !doneSet.has(section.id));
  const canLazyLoad = item.packId === 'llm';

  const [activeSection, setActiveSection] = useState(item.sections[0]?.id ?? '');
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());
  const [sectionErrors, setSectionErrors] = useState<Record<string, string>>({});
  const controllersRef = useRef<Map<string, AbortController>>(new Map());

  useEffect(() => {
    setActiveSection(item.sections[0]?.id ?? '');
    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      { rootMargin: '-18% 0px -68% 0px', threshold: 0 },
    );

    item.sections.forEach((section) => {
      const element = document.getElementById(section.id);
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, [item.id, item.sections.length]);

  useEffect(() => {
    const controllers = controllersRef.current;
    return () => {
      controllers.forEach((controller) => controller.abort());
      controllers.clear();
    };
  }, []);

  const scrollToSection = (sectionId: string) => {
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const loadSection = (sectionId: string) => {
    const section = item.sections.find((entry) => entry.id === sectionId);
    if (!section || !canLazyLoad || isSectionLoaded(section)) return;
    if (controllersRef.current.has(sectionId)) return;

    const controller = new AbortController();
    controllersRef.current.set(sectionId, controller);
    setLoadingIds((previous) => new Set(previous).add(sectionId));
    setSectionErrors((previous) => {
      const next = { ...previous };
      delete next[sectionId];
      return next;
    });

    generateGuideSectionDetail(item, sectionId, item.language ?? language, controller.signal)
      .then((detail) => {
        if (controller.signal.aborted) return;
        updateItem(item.id, (current) => {
          if (current.type !== 'guide') return current;
          return {
            ...current,
            sections: current.sections.map((entry) =>
              entry.id !== sectionId
                ? entry
                : {
                    ...entry,
                    paragraphs: detail.paragraphs,
                    bullets: detail.bullets,
                    callout: detail.callout,
                    code: detail.code,
                    detailLoaded: true,
                  },
            ),
          };
        });
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setSectionErrors((previous) => ({
          ...previous,
          [sectionId]: describeLlmError(caught, language),
        }));
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        controllersRef.current.delete(sectionId);
        setLoadingIds((previous) => {
          const next = new Set(previous);
          next.delete(sectionId);
          return next;
        });
      });
  };

  const openSection = (sectionId: string) => {
    const section = item.sections.find((entry) => entry.id === sectionId);
    if (!section) return;
    setActiveSection(sectionId);
    if (!isSectionLoaded(section) && canLazyLoad) loadSection(sectionId);
    scrollToSection(sectionId);
  };

  return (
    <div>
      <div className="soft-card mb-6 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-4 sm:flex-nowrap">
            <ProgressRing
              value={progress}
              size={78}
              stroke={7}
              tone="emerald"
              label={t('{progress}% of guide read', { progress })}
            />
            <div>
              <p className="text-sm font-semibold text-white">
                {complete ? t('Guide complete') : t('Reading progress')}
              </p>
              <p className="mt-1 text-sm text-slate-400">
                {t('{read} of {total} sections marked as read', { read: readCount, total })}
              </p>
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5" strokeWidth={1.8} />~
                {t('{minutes} min read', { minutes: item.estimatedMinutes })} · {t(item.level)}
              </p>
            </div>
          </div>

          {complete ? (
            <span className="inline-flex h-11 w-fit items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-4 text-sm font-medium text-emerald-200">
              <Trophy className="h-4 w-4" strokeWidth={1.9} />
              {t('All sections read')}
            </span>
          ) : nextSection ? (
            <button
              type="button"
              onClick={() => openSection(nextSection.id)}
              className="btn-primary focus-ring inline-flex h-11 w-fit items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white"
            >
              <BookOpen className="h-4 w-4" strokeWidth={1.9} />
              {readCount > 0 ? t('Continue reading') : t('Start reading')}
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)] xl:gap-8">
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-4">
            <nav aria-label={t('On this page')} className="soft-card rounded-3xl p-4">
              <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                {t('On this page')}
              </p>
              <ul className="mt-2 space-y-1">
                {item.sections.map((section) => {
                  const done = doneSet.has(section.id);
                  const active = activeSection === section.id;
                  const loading = loadingIds.has(section.id);
                  return (
                    <li key={section.id}>
                      <button
                        type="button"
                        onClick={() => openSection(section.id)}
                        className={cn(
                          'focus-ring flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] leading-5 transition',
                          active
                            ? 'bg-emerald-500/[0.08] text-emerald-100'
                            : 'text-slate-400 hover:bg-white/[0.03] hover:text-slate-200',
                        )}
                      >
                        <span
                          className={cn(
                            'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border',
                            done
                              ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-300'
                              : active
                                ? 'border-emerald-400/40 text-emerald-200'
                                : 'border-slate-700 text-transparent',
                          )}
                        >
                          {done ? (
                            <Check className="h-2.5 w-2.5" strokeWidth={3} />
                          ) : loading ? (
                            <Loader2 className="h-2.5 w-2.5 animate-spin text-emerald-300" />
                          ) : null}
                        </span>
                        <span className="line-clamp-2">{section.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs leading-5 text-slate-500">
              <span className="font-medium text-slate-300">{t('Read actively:')}</span>{' '}
              {t('after each section, explain the main idea in one sentence before marking it read.')}
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          {item.outcomes.length > 0 ? (
            <section className="mb-5 rounded-3xl border border-emerald-400/15 bg-emerald-500/[0.045] p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-500/10 text-emerald-300">
                  <Target className="h-4 w-4" strokeWidth={1.9} />
                </span>
                <h2 className="text-base font-bold tracking-tight text-white">
                  {t("What you'll be able to do")}
                </h2>
              </div>
              <ul className="mt-4 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                {item.outcomes.map((outcome) => (
                  <li
                    key={outcome}
                    className="flex items-start gap-2.5 text-sm leading-6 text-slate-300"
                  >
                    <CheckCircle2
                      className="mt-1 h-4 w-4 shrink-0 text-emerald-300/80"
                      strokeWidth={1.9}
                    />
                    <span>{outcome}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <div className="space-y-5">
            {item.sections.map((section, index) => {
              const read = doneSet.has(section.id);
              const loaded = isSectionLoaded(section);
              const loading = loadingIds.has(section.id);
              const error = sectionErrors[section.id];
              const callout = section.callout ? CALLOUT_STYLES[section.callout.tone] : null;
              const CalloutIcon = callout?.Icon;

              return (
                <section
                  key={section.id}
                  id={section.id}
                  className={cn(
                    'scroll-mt-24 rounded-3xl border p-5 transition sm:p-7',
                    read
                      ? 'border-emerald-400/15 bg-emerald-500/[0.025]'
                      : loaded
                        ? 'soft-card'
                        : 'border-white/[0.08] bg-[var(--surface-section)]',
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300/80">
                      {t('Section {number}', {
                        number: String(index + 1).padStart(2, '0'),
                      })}
                    </span>
                    <span className="inline-flex items-center gap-2 text-xs text-slate-500">
                      <Clock className="h-3.5 w-3.5" strokeWidth={1.8} />
                      {t('{minutes} min read', { minutes: section.minutes })}
                      {read ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-200">
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                          {t('Read')}
                        </span>
                      ) : null}
                    </span>
                  </div>

                  <h2 className="mt-3 font-display text-2xl font-bold leading-tight tracking-tight text-white">
                    {section.title}
                  </h2>

                  {!loaded ? (
                    <>
                      {section.summary ? (
                        <p className="mt-3 text-[15px] leading-7 text-slate-400">
                          <RichText text={section.summary} />
                        </p>
                      ) : null}

                      {loading ? (
                        <div
                          className="mt-6 rounded-2xl border border-emerald-400/20 bg-emerald-500/[0.05] p-5"
                          role="status"
                          aria-live="polite"
                        >
                          <div className="flex items-center gap-3">
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-emerald-400/20 bg-emerald-500/10 text-emerald-200">
                              <Loader2 className="h-4 w-4 animate-spin" />
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-white">
                                {t('Writing this section...')}
                              </p>
                              <p className="mt-0.5 text-xs leading-5 text-slate-400">
                                {t('The model is generating only this section, with explanations and a callout.')}
                              </p>
                            </div>
                          </div>
                          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                            <div className="relative h-full w-full overflow-hidden">
                              <div className="animate-progress-slide absolute inset-y-0 left-0 w-1/3 rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400" />
                            </div>
                          </div>
                          <div className="mt-5 space-y-2.5" aria-hidden="true">
                            <div className="h-3 w-full animate-pulse rounded-full bg-white/[0.06]" />
                            <div className="h-3 w-11/12 animate-pulse rounded-full bg-white/[0.05]" />
                            <div className="h-3 w-4/5 animate-pulse rounded-full bg-white/[0.04]" />
                          </div>
                        </div>
                      ) : error ? (
                        <div className="mt-5 rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] p-5">
                          <div className="flex items-center gap-2 text-sm font-semibold text-amber-100">
                            <AlertTriangle className="h-4 w-4" strokeWidth={1.9} />
                            {t('Could not generate this section')}
                          </div>
                          <p className="mt-2 text-sm leading-6 text-slate-300">{error}</p>
                          <button
                            type="button"
                            onClick={() => loadSection(section.id)}
                            className="focus-ring mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-sm font-medium text-slate-100 transition hover:bg-white/[0.08]"
                          >
                            <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
                            {t('Try again')}
                          </button>
                        </div>
                      ) : canLazyLoad ? (
                        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <p className="text-xs leading-5 text-slate-500">
                            {t('This section is written on demand, only when you choose to read it.')}
                          </p>
                          <button
                            type="button"
                            onClick={() => openSection(section.id)}
                            className="btn-primary focus-ring inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white"
                          >
                            <Sparkles className="h-4 w-4" strokeWidth={1.9} />
                            {t('Generate and read')}
                          </button>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <>
                      {section.paragraphs.map((paragraph, paragraphIndex) => (
                        <p
                          key={paragraphIndex}
                          className="mt-4 text-[15px] leading-7 text-slate-300"
                        >
                          <RichText text={paragraph} />
                        </p>
                      ))}

                      {section.bullets.length > 0 ? (
                        <ul className="mt-5 space-y-3">
                          {section.bullets.map((bullet) => (
                            <li
                              key={bullet}
                              className="flex gap-3 text-sm leading-6 text-slate-300"
                            >
                              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300/80" />
                              <span>
                                <RichText text={bullet} />
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : null}

                      {section.code ? (
                        <div className="mt-6 overflow-hidden rounded-2xl border border-white/[0.07] bg-[var(--surface-code)]">
                          <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] bg-white/[0.025] px-4 py-2.5">
                            <span className="text-xs font-medium text-slate-300">
                              {section.code.label}
                            </span>
                            <span className="rounded-md border border-white/[0.06] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                              {section.code.language}
                            </span>
                          </div>
                          <pre className="custom-scroll overflow-x-auto p-4 text-[12.5px] leading-6 text-slate-300">
                            <code className="font-mono">{section.code.code}</code>
                          </pre>
                        </div>
                      ) : null}

                      {section.callout && callout && CalloutIcon ? (
                        <div className={cn('mt-6 flex gap-3 rounded-2xl border p-4 sm:p-5', callout.box)}>
                          <CalloutIcon
                            className={cn('mt-0.5 h-4 w-4 shrink-0', callout.icon)}
                            strokeWidth={1.9}
                          />
                          <div>
                            <p className={cn('text-sm font-semibold', callout.title)}>
                              {section.callout.title}
                            </p>
                            <p className="mt-1.5 text-sm leading-6 text-slate-300">
                              <RichText text={section.callout.body} />
                            </p>
                          </div>
                        </div>
                      ) : null}

                      <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs leading-5 text-slate-500">
                          {read
                            ? t('Marked as read. Revisit this section anytime.')
                            : t('Finished this section? Mark it read to track your progress.')}
                        </p>
                        <button
                          type="button"
                          onClick={() => toggleUnit(item.id, section.id)}
                          className={cn(
                            'focus-ring inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition',
                            read
                              ? 'border border-emerald-400/25 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/15'
                              : 'btn-primary text-white',
                          )}
                        >
                          {read ? (
                            <>
                              <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                              {t('Read — click to undo')}
                            </>
                          ) : (
                            <>
                              <Check className="h-4 w-4" strokeWidth={2.2} />
                              {t('Mark section as read')}
                            </>
                          )}
                        </button>
                      </div>
                    </>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
