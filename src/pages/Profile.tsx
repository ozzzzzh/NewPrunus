import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Flame,
  Loader2,
  Save,
  Target,
  Timer,
  TrendingUp,
} from 'lucide-react';
import { ActivityCalendar } from '../components/ActivityCalendar';
import { ProgressBar } from '../components/Progress';
import { UserAvatar } from '../components/UserAvatar';
import { useAppActions, useAppData, useAppPreferences } from '../context/AppContext';
import { AVATAR_OPTIONS } from '../lib/avatar';
import {
  MAX_DAILY_MINUTES,
  MIN_DAILY_MINUTES,
  buildStudyPlan,
  normalizeStudyPlan,
} from '../lib/studyPlan';
import { getStreak } from '../lib/utils';
import { accountErrorMessage, planDisplayName } from '../lib/account';

export function Profile() {
  const { user, data, account } = useAppData();
  const { openAuth, updateProfile, setStudyPlan, notify } = useAppActions();
  const { language, t } = useAppPreferences();
  const [name, setName] = useState(user?.name ?? '');
  const [avatarId, setAvatarId] = useState(user?.avatar ?? 'sprout');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setAvatarId(user.avatar ?? 'sprout');
  }, [user?.id]);

  const settings = useMemo(() => normalizeStudyPlan(data.studyPlan), [data.studyPlan]);
  const plan = useMemo(
    () => buildStudyPlan(data, settings, new Date()),
    [data, settings],
  );
  const locale = language === 'zh' ? 'zh-CN' : 'en-US';
  const streak = getStreak(data.activity, new Date());
  const today = plan.today;
  const firstTodayUnit = today.units[0] ?? plan.nextUnit;

  if (!user) {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-lg flex-col items-center justify-center px-4 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl border border-brand-400/25 bg-brand-500/10 text-brand-200">
          <Target className="h-6 w-6" strokeWidth={1.8} />
        </span>
        <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-white">
          {t('Your learning space')}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          {t('Sign in to set your avatar, nickname and daily study plan.')}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => openAuth('signin')}
            className="btn-primary focus-ring inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold text-white"
          >
            {t('Sign in')}
          </button>
          <Link
            to="/progress"
            className="focus-ring inline-flex h-10 items-center rounded-xl border border-[var(--line)] px-4 text-sm font-medium text-slate-200 hover:bg-[var(--surface-hover)]"
          >
            {t('View progress')}
          </Link>
        </div>
      </div>
    );
  }

  const saveProfile = async () => {
    if (savingProfile) return;
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setProfileError(t('Enter your name (at least 2 characters).'));
      return;
    }
    setSavingProfile(true);
    setProfileError(null);
    try {
      await updateProfile({ name: cleanName, avatar: avatarId });
      notify(t('Profile saved'));
    } catch (caught) {
      setProfileError(t(accountErrorMessage(caught)));
    } finally {
      setSavingProfile(false);
    }
  };

  const finishLabel = plan.estimatedFinishDate
    ? plan.estimatedFinishDate.toLocaleDateString(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-300/90">
            {t('Profile')}
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-white">
            {t('Your learning space')}
          </h1>
        </div>
        <Link
          to="/progress"
          className="focus-ring inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--line)] px-4 text-sm font-medium text-slate-200 hover:bg-[var(--surface-hover)]"
        >
          <TrendingUp className="h-4 w-4 text-brand-300" />
          {t('View progress')}
        </Link>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface-card)] p-5">
          <div className="flex items-center gap-3">
            <UserAvatar name={user.name} avatar={avatarId} className="h-14 w-14 text-base" />
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-semibold text-white">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
              <p className="mt-1 text-[11px] text-slate-500">
                {t('Joined {date}', {
                  date: new Date(user.createdAt).toLocaleDateString(locale, {
                    year: 'numeric',
                    month: 'short',
                  }),
                })}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <label className="block text-xs font-semibold text-slate-300" htmlFor="profile-nickname">
              {t('Nickname')}
            </label>
            <input
              id="profile-nickname"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              className="mt-2 h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface-input)] px-3.5 text-sm text-white outline-none transition focus:border-brand-400/60 focus:ring-2 focus:ring-brand-500/10"
            />
          </div>

          <div className="mt-5">
            <span className="block text-xs font-semibold text-slate-300">{t('Avatar')}</span>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {AVATAR_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-label={t('Avatar {name}', { name: option.label })}
                  aria-pressed={avatarId === option.id}
                  onClick={() => setAvatarId(option.id)}
                  className={`focus-ring grid h-11 place-items-center rounded-xl border text-lg transition ${
                    avatarId === option.id
                      ? 'border-brand-400/70 bg-brand-500/15 ring-2 ring-brand-400/20'
                      : 'border-[var(--line)] bg-[var(--surface-faint)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  {option.emoji}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void saveProfile()}
              aria-busy={savingProfile}
              className="btn-primary focus-ring inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white"
            >
              {savingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {t('Save profile')}
            </button>
            {account ? (
              <Link
                to="/billing"
                className="focus-ring inline-flex h-10 items-center rounded-xl border border-[var(--line)] px-3 text-xs font-medium text-slate-300 hover:bg-[var(--surface-hover)]"
              >
                {t('{plan} plan', { plan: planDisplayName(account.plan, language) })}
              </Link>
            ) : null}
            {profileError ? (
              <p role="alert" className="w-full text-xs text-rose-300">
                {profileError}
              </p>
            ) : null}
          </div>

          <div className="mt-5 flex items-center gap-3 border-t border-[var(--line-subtle)] pt-4 text-xs text-slate-400">
            <Flame className="h-4 w-4 text-amber-300" strokeWidth={1.9} />
            {t('{count}-day streak', { count: streak })}
            <Link to="/progress" className="ml-auto text-brand-300 hover:text-brand-200">
              {t('View progress')}
            </Link>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface-card)] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
                <Timer className="h-4 w-4 text-brand-300" strokeWidth={1.9} />
                {t('Study plan')}
              </h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                {t('Drag the sliders to set how much you want to study each day.')}
              </p>
            </div>
            <span className="rounded-full border border-brand-400/20 bg-brand-500/10 px-2.5 py-1 text-[11px] font-medium text-brand-200">
              {t('{minutes} min/day', { minutes: settings.dailyMinutes })}
            </span>
          </div>

          <div className="mt-5 space-y-5">
            <label className="block">
              <span className="flex items-center justify-between text-xs font-medium text-slate-300">
                <span>{t('Daily study intensity')}</span>
                <span className="text-slate-500">{t('{minutes} minutes', { minutes: settings.dailyMinutes })}</span>
              </span>
              <input
                type="range"
                min={MIN_DAILY_MINUTES}
                max={MAX_DAILY_MINUTES}
                step={5}
                value={settings.dailyMinutes}
                onChange={(event) =>
                  setStudyPlan({ ...settings, dailyMinutes: Number(event.target.value) })
                }
                aria-label={t('Daily study intensity')}
                className="mt-3 w-full accent-brand-400"
              />
              <span className="mt-1 flex justify-between text-[10px] text-slate-600">
                <span>{t('{minutes} min', { minutes: MIN_DAILY_MINUTES })}</span>
                <span>{t('{minutes} min', { minutes: MAX_DAILY_MINUTES })}</span>
              </span>
            </label>

            <label className="block">
              <span className="flex items-center justify-between text-xs font-medium text-slate-300">
                <span>{t('Study days per week')}</span>
                <span className="text-slate-500">{t('{count} days', { count: settings.daysPerWeek })}</span>
              </span>
              <input
                type="range"
                min={1}
                max={7}
                step={1}
                value={settings.daysPerWeek}
                onChange={(event) =>
                  setStudyPlan({ ...settings, daysPerWeek: Number(event.target.value) })
                }
                aria-label={t('Study days per week')}
                className="mt-3 w-full accent-brand-400"
              />
            </label>
          </div>

          <div className="mt-5 rounded-xl border border-brand-400/20 bg-brand-500/[0.06] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <CalendarDays className="h-4 w-4 text-brand-300" strokeWidth={1.9} />
                {t('Today’s plan')}
              </h3>
              <span className="text-[11px] text-slate-500">
                {t('{count} units · {minutes} min', {
                  count: today.units.length,
                  minutes: today.minutes,
                })}
              </span>
            </div>
            {plan.totalPendingUnits === 0 ? (
              <p className="mt-3 flex items-center gap-2 text-sm text-emerald-200">
                <CheckCircle2 className="h-4 w-4" />
                {t('All caught up — enjoy the rest or explore something new.')}
              </p>
            ) : !today.isStudyDay ? (
              <p className="mt-3 text-sm leading-6 text-slate-300">
                {t('Today is a rest day in your plan. Your next study day is ready below.')}
              </p>
            ) : today.units.length === 0 ? (
              <p className="mt-3 text-sm leading-6 text-slate-300">
                {t('No lessons left for today. Adjust the slider to plan more.')}
              </p>
            ) : (
              <>
                <ul className="mt-3 space-y-2">
                  {today.units.map((unit) => (
                    <li key={unit.id}>
                      <Link
                        to={unit.href}
                        className="focus-ring flex items-center justify-between gap-3 rounded-lg border border-[var(--line-subtle)] bg-[var(--surface-faint)] px-3 py-2 text-sm text-slate-200 transition hover:border-brand-400/30 hover:bg-[var(--surface-hover)]"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{unit.title}</span>
                          <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                            {unit.itemTitle}
                          </span>
                        </span>
                        <span className="shrink-0 text-[11px] text-slate-500">
                          {t('{minutes} min', { minutes: unit.minutes })}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="mt-3">
                  <ProgressBar
                    value={plan.todayProgressPercent}
                    label={t('Today’s plan progress')}
                  />
                  <p className="mt-2 text-[11px] text-slate-500">
                    {t('{done} of {target} planned steps completed today', {
                      done: plan.todayCompletedSteps,
                      target: plan.todayTargetUnits,
                    })}
                  </p>
                </div>
              </>
            )}
            {firstTodayUnit ? (
              <Link
                to={firstTodayUnit.href}
                className="focus-ring mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-500/15 px-3 text-xs font-semibold text-brand-100 transition hover:bg-brand-500/25"
              >
                {t('Start today’s first unit')}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] p-3">
              <span className="block text-[10px] uppercase tracking-[0.12em] text-slate-500">
                {t('Remaining units')}
              </span>
              <span className="mt-1 block font-display text-lg font-semibold text-white">
                {plan.remainingUnits}
              </span>
            </div>
            <div className="rounded-xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] p-3">
              <span className="block text-[10px] uppercase tracking-[0.12em] text-slate-500">
                {t('Estimated finish')}
              </span>
              <span className="mt-1 block font-display text-sm font-semibold text-white">
                {finishLabel ?? t('No pending units')}
              </span>
            </div>
            <div className="rounded-xl border border-[var(--line-subtle)] bg-[var(--surface-faint)] p-3">
              <span className="block text-[10px] uppercase tracking-[0.12em] text-slate-500">
                {t('Study days needed')}
              </span>
              <span className="mt-1 block font-display text-lg font-semibold text-white">
                {plan.estimatedStudyDays}
              </span>
            </div>
          </div>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <ActivityCalendar activity={data.activity} />
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface-card)] p-5">
          <h2 className="font-display text-lg font-semibold text-white">{t('Next 7 days')}</h2>
          <ul className="mt-3 space-y-2">
            {plan.schedule.slice(0, 7).map((day) => (
              <li
                key={day.dateKey}
                className="flex items-center justify-between gap-3 rounded-lg border border-[var(--line-subtle)] bg-[var(--surface-faint)] px-3 py-2 text-xs"
              >
                <span className={day.isToday ? 'font-semibold text-brand-200' : 'text-slate-300'}>
                  {day.date.toLocaleDateString(locale, { weekday: 'short', month: 'numeric', day: 'numeric' })}
                </span>
                <span className="text-slate-500">
                  {!day.isStudyDay
                    ? t('Rest day')
                    : day.units.length > 0
                      ? t('{count} units · {minutes} min', {
                          count: day.units.length,
                          minutes: day.minutes,
                        })
                      : t('All done')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
