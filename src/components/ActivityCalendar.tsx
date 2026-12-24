import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';
import { buildMonthCalendar, monthActivityStats } from '../lib/studyPlan';
import { cn } from '../lib/utils';

export function ActivityCalendar({ activity }: { activity: { at: string }[] }) {
  const { language, t } = useAppPreferences();
  const now = new Date();
  const [cursor, setCursor] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const year = cursor.getFullYear();
  const monthIndex = cursor.getMonth();
  const locale = language === 'zh' ? 'zh-CN' : 'en-US';
  const cells = useMemo(
    () => buildMonthCalendar(activity, year, monthIndex, new Date()),
    [activity, year, monthIndex],
  );
  const stats = useMemo(
    () => monthActivityStats(activity, year, monthIndex),
    [activity, year, monthIndex],
  );
  const weekdays =
    language === 'zh'
      ? ['一', '二', '三', '四', '五', '六', '日']
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const monthLabel = cursor.toLocaleDateString(locale, { year: 'numeric', month: 'long' });

  return (
    <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface-card)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">{monthLabel}</h2>
          <p className="mt-1 text-[11px] text-slate-500">
            {t('{days} active days · {events} steps', {
              days: stats.activeDays,
              events: stats.events,
            })}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={t('Previous month')}
            onClick={() => setCursor(new Date(year, monthIndex - 1, 1))}
            className="focus-ring grid h-8 w-8 place-items-center rounded-lg border border-[var(--line)] text-slate-400 transition hover:bg-[var(--surface-hover)] hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={t('Next month')}
            onClick={() => setCursor(new Date(year, monthIndex + 1, 1))}
            className="focus-ring grid h-8 w-8 place-items-center rounded-lg border border-[var(--line)] text-slate-400 transition hover:bg-[var(--surface-hover)] hover:text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-slate-500">
        {weekdays.map((day) => (
          <span key={day} className="py-1">
            {day}
          </span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          const active = cell.count > 0;
          return (
            <div
              key={cell.dateKey}
              title={t('{date}: {count} steps', {
                date: cell.date.toLocaleDateString(locale),
                count: cell.count,
              })}
              className={cn(
                'relative flex h-11 flex-col items-center justify-center rounded-lg border text-xs transition',
                cell.inMonth ? 'text-slate-300' : 'text-slate-700',
                cell.isFuture && cell.inMonth && 'opacity-45',
                active
                  ? 'border-brand-400/40 bg-brand-500/20 font-semibold text-brand-100'
                  : 'border-transparent',
                cell.isToday && 'ring-2 ring-brand-300/60',
              )}
            >
              <span>{cell.day}</span>
              {active ? (
                <span className="mt-0.5 h-1 w-1 rounded-full bg-brand-200" />
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex items-center gap-4 text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-brand-500/50" />
          {t('Active day')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full ring-2 ring-brand-300/60" />
          {t('Today')}
        </span>
      </div>
    </section>
  );
}
