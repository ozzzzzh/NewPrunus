import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, Sparkles } from 'lucide-react';
import { useAppActions, useAppData, useAppPreferences } from '../context/AppContext';
import {
  accountErrorMessage,
  cancelMockSubscription,
  formatMoney,
  openBillingPortal,
  planDisplayName,
  resendVerificationEmail,
} from '../lib/account';
import { cn } from '../lib/utils';

function percent(used: number, limit: number) {
  if (!Number.isFinite(limit) || limit <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((used / limit) * 100)));
}

export function Billing() {
  const { user, account } = useAppData();
  const { openAuth, refreshAccount, notify } = useAppActions();
  const { language, t } = useAppPreferences();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const formatDate = (iso: string | null | undefined) => {
    if (!iso) return '—';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString(language === 'zh' ? 'zh-CN' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  if (!user) {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-lg flex-col items-center justify-center px-4 text-center">
        <h1 className="font-display text-2xl font-bold tracking-tight text-white">
          {t('Billing and usage')}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          {t('Sign in to see your plan, AI usage and payment history.')}
        </p>
        <div className="mt-5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => openAuth('signin')}
            className="btn-primary focus-ring inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold text-white"
          >
            {t('Sign in')}
          </button>
          <Link
            to="/pricing"
            className="focus-ring inline-flex h-10 items-center rounded-xl border border-[var(--line)] px-4 text-sm font-medium text-slate-200 hover:bg-[var(--surface-hover)]"
          >
            {t('See plans')}
          </Link>
        </div>
      </div>
    );
  }

  const plan = account?.plan;
  const subscription = account?.subscription ?? null;
  const usage = account?.usage ?? null;
  const billingMode = account?.billingMode ?? 'disabled';
  const planName = plan ? planDisplayName(plan, language) : t('Free');

  const manageBilling = async () => {
    if (busy) return;
    setBusy('portal');
    setError(null);
    try {
      const result = await openBillingPortal();
      if (result.mode === 'stripe' && result.url) {
        window.location.assign(result.url);
        return;
      }
      notify(t('Use the plan and usage controls below.'));
    } catch (caught) {
      setError(t(accountErrorMessage(caught)));
    } finally {
      setBusy(null);
    }
  };

  const cancelMock = async () => {
    if (busy) return;
    setBusy('cancel');
    setError(null);
    try {
      await cancelMockSubscription();
      await refreshAccount();
      notify(t('Your subscription will end at the end of the current period.'));
    } catch (caught) {
      setError(t(accountErrorMessage(caught)));
    } finally {
      setBusy(null);
    }
  };

  const resendVerification = async () => {
    if (busy) return;
    setBusy('verify');
    setError(null);
    try {
      await resendVerificationEmail();
      notify(t('Verification email requested. Check your inbox.'));
    } catch (caught) {
      setError(t(accountErrorMessage(caught)));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[960px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white">
            {t('Billing and usage')}
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            {t('Manage your plan and watch this month’s AI usage.')}
          </p>
        </div>
        <Link
          to="/pricing"
          className="focus-ring inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--line)] px-4 text-sm font-medium text-slate-100 hover:bg-[var(--surface-hover)]"
        >
          <Sparkles className="h-4 w-4 text-brand-300" />
          {t('Change plan')}
        </Link>
      </div>

      {billingMode === 'mock' ? (
        <div className="mt-5 rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-2.5 text-xs leading-5 text-amber-200">
          {t('Test payment mode is enabled. No real charges will be made.')}
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {account?.requireEmailVerification && !user.emailVerified ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <span>{t('Verify your email to start a subscription.')}</span>
          <button
            type="button"
            onClick={resendVerification}
            disabled={Boolean(busy)}
            className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-300/30 px-3 text-xs font-medium hover:bg-amber-500/10 disabled:opacity-60"
          >
            {busy === 'verify' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {t('Resend verification email')}
          </button>
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface-card)] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
              {t('Current plan')}
            </h2>
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                subscription
                  ? 'bg-brand-500/15 text-brand-200'
                  : 'border border-[var(--line)] text-slate-400',
              )}
            >
              {subscription?.status ?? t('Free')}
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-2xl font-bold text-white">{planName}</span>
            {plan ? (
              <span className="text-xs text-slate-500">
                {formatMoney(plan.priceCents, plan.currency, language)} / {t('month')}
              </span>
            ) : null}
          </div>
          {subscription ? (
            <div className="mt-3 space-y-1 text-xs leading-5 text-slate-400">
              <p>
                {t('Current period ends {date}', {
                  date: formatDate(subscription.currentPeriodEnd),
                })}
              </p>
              {subscription.cancelAtPeriodEnd ? (
                <p className="text-amber-300">
                  {t('Cancels automatically at the end of the current period.')}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="mt-3 text-xs leading-5 text-slate-400">
              {t('You are on the free plan. Upgrade whenever you need more AI usage.')}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {billingMode === 'stripe' ? (
              <button
                type="button"
                onClick={manageBilling}
                disabled={Boolean(busy)}
                className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 text-xs font-medium text-slate-200 hover:bg-[var(--surface-hover)] disabled:opacity-60"
              >
                {busy === 'portal' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ExternalLink className="h-3.5 w-3.5" />
                )}
                {t('Manage billing')}
              </button>
            ) : null}
            {billingMode === 'mock' && subscription && !subscription.cancelAtPeriodEnd ? (
              <button
                type="button"
                onClick={cancelMock}
                disabled={Boolean(busy)}
                className="focus-ring inline-flex h-9 items-center rounded-lg border border-[var(--line)] px-3 text-xs font-medium text-slate-300 hover:bg-[var(--surface-hover)] disabled:opacity-60"
              >
                {busy === 'cancel' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {t('Cancel subscription')}
              </button>
            ) : null}
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface-card)] p-5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
            {t('This month’s usage')}
          </h2>
          {usage ? (
            <div className="mt-4 space-y-5">
              <div>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium text-slate-300">{t('AI tokens')}</span>
                  <span className="text-slate-400">
                    {usage.tokensUsed.toLocaleString()} / {usage.tokenLimit.toLocaleString()}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface-active)]">
                  <div
                    className="h-full rounded-full bg-brand-400 transition-[width]"
                    style={{ width: `${percent(usage.tokensUsed, usage.tokenLimit)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  {t('{count} tokens remaining', {
                    count: usage.tokensRemaining.toLocaleString(),
                  })}
                </p>
              </div>
              <div>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium text-slate-300">{t('Courses')}</span>
                  <span className="text-slate-400">
                    {usage.coursesUsed} / {usage.courseLimit}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface-active)]">
                  <div
                    className="h-full rounded-full bg-brand-400 transition-[width]"
                    style={{ width: `${percent(usage.coursesUsed, usage.courseLimit)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  {t('{count} courses remaining this month', {
                    count: usage.coursesRemaining,
                  })}
                </p>
              </div>
              <p className="text-[11px] text-slate-500">
                {t('Quota resets on {date}.', { date: formatDate(usage.periodEnd) })}
              </p>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-400">{t('Usage data will appear here soon.')}</p>
          )}
        </section>
      </div>

      {account?.orders && account.orders.length > 0 ? (
        <section className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--surface-card)] p-5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
            {t('Payment history')}
          </h2>
          <ul className="mt-3 divide-y divide-[var(--line-subtle)] text-xs text-slate-300">
            {account.orders.map((order) => {
              const orderPlan = account.plans.find((entry) => entry.id === order.planId);
              return (
                <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span className="flex items-center gap-2">
                    <CheckCircle2
                      className={cn(
                        'h-3.5 w-3.5',
                        order.status === 'paid' ? 'text-emerald-300' : 'text-slate-500',
                      )}
                    />
                    {orderPlan ? planDisplayName(orderPlan, language) : order.planId}
                    <span className="text-slate-500">{formatDate(order.createdAt)}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="text-slate-400">{order.status}</span>
                    <span className="font-medium text-slate-200">
                      {formatMoney(order.amountCents, order.currency, language)}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <p className="mt-5 text-xs leading-5 text-slate-500">
        {t('Billing questions? Contact support.')}
      </p>
    </div>
  );
}
