import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Sparkles, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppActions, useAppData, useAppPreferences } from '../context/AppContext';
import {
  accountErrorMessage,
  completeMockCheckout,
  fetchPlans,
  formatMoney,
  planDisplayName,
  startCheckout,
} from '../lib/account';
import { cn } from '../lib/utils';
import type { PlanInfo } from '../types';

function formatTokens(value: number) {
  if (value >= 1_000_000) return `${Number((value / 1_000_000).toFixed(1))}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(value);
}

interface MockOrder {
  orderId: string;
  planId: string;
  amountCents: number;
  currency: string;
}

export function Pricing() {
  const { user, account } = useAppData();
  const { openAuth, refreshAccount, notify } = useAppActions();
  const { language, t } = useAppPreferences();
  const navigate = useNavigate();
  const [plans, setPlans] = useState<PlanInfo[]>(account?.plans ?? []);
  const [billingMode, setBillingMode] = useState(account?.billingMode ?? 'disabled');
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [mockOrder, setMockOrder] = useState<MockOrder | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (account?.plans?.length) {
      setPlans(account.plans);
      setBillingMode(account.billingMode);
    }
  }, [account]);

  useEffect(() => {
    if (plans.length > 0) return;
    let cancelled = false;
    fetchPlans()
      .then((result) => {
        if (cancelled) return;
        setPlans(result.plans ?? []);
        setBillingMode(result.billingMode ?? 'disabled');
      })
      .catch(() => {
        // Account overview also carries plans; the page stays usable if this call fails.
      });
    return () => {
      cancelled = true;
    };
  }, [plans.length]);

  const currentPlanId = account?.plan.id ?? 'free';

  const beginCheckout = async (plan: PlanInfo) => {
    if (!user) {
      openAuth('signup');
      return;
    }
    if (plan.id === currentPlanId || busyPlan) return;
    setBusyPlan(plan.id);
    setError(null);
    try {
      const result = await startCheckout(plan.id);
      if (result.mode === 'stripe' && result.url) {
        window.location.assign(result.url);
        return;
      }
      if (result.mode === 'mock') {
        setMockOrder({
          orderId: result.orderId,
          planId: result.planId,
          amountCents: result.amountCents,
          currency: result.currency,
        });
      }
    } catch (caught) {
      setError(t(accountErrorMessage(caught)));
    } finally {
      setBusyPlan(null);
    }
  };

  const confirmMockPayment = async () => {
    if (!mockOrder || busyPlan) return;
    setBusyPlan(mockOrder.planId);
    setError(null);
    try {
      await completeMockCheckout(mockOrder.orderId);
      await refreshAccount();
      setMockOrder(null);
      notify(t('Subscription activated'));
      navigate('/billing');
    } catch (caught) {
      setError(t(accountErrorMessage(caught)));
      setMockOrder(null);
    } finally {
      setBusyPlan(null);
    }
  };

  const mockPlan = mockOrder ? plans.find((plan) => plan.id === mockOrder.planId) : null;

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/20 bg-brand-500/10 px-3 py-1 text-[11px] font-medium text-brand-200">
          <Sparkles className="h-3.5 w-3.5" />
          {t('Plans')}
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {t('Plans for steady learning')}
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          {t('Choose a monthly AI quota that fits how much you learn. Cancel anytime.')}
        </p>
      </div>

      {billingMode === 'mock' ? (
        <div className="mx-auto mt-6 max-w-2xl rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-2.5 text-center text-xs leading-5 text-amber-200">
          {t('Test payment mode is enabled. No real charges will be made.')}
        </div>
      ) : null}
      {billingMode === 'disabled' ? (
        <div className="mx-auto mt-6 max-w-2xl rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] px-4 py-2.5 text-center text-xs leading-5 text-slate-400">
          {t('Payments are not enabled yet.')}
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mx-auto mt-5 max-w-2xl rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-center text-xs text-rose-200"
        >
          {error}
        </div>
      ) : null}

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = plan.id === currentPlanId;
          const featured = plan.id === 'basic';
          const displayName = planDisplayName(plan, language);
          return (
            <div
              key={plan.id}
              className={cn(
                'flex flex-col rounded-2xl border p-5',
                featured
                  ? 'border-brand-400/40 bg-brand-500/[0.07] shadow-[var(--elev-2)]'
                  : 'border-[var(--line)] bg-[var(--surface-card)]',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-white">{displayName}</h2>
                {featured ? (
                  <span className="rounded-full bg-brand-500/15 px-2 py-0.5 text-[10px] font-semibold text-brand-200">
                    {t('Popular')}
                  </span>
                ) : null}
              </div>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="font-display text-3xl font-bold tracking-tight text-white">
                  {formatMoney(plan.priceCents, plan.currency, language)}
                </span>
                <span className="text-xs text-slate-500">/ {t('month')}</span>
              </div>
              <ul className="mt-5 flex-1 space-y-2.5 text-[13px] leading-5 text-slate-300">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" />
                  <span>
                    {t('{count} courses per month', { count: plan.limits.coursesPerMonth })}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" />
                  <span>
                    {t('{tokens} AI tokens per month', {
                      tokens: formatTokens(plan.limits.tokensPerMonth),
                    })}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className={cn(
                      'mt-0.5 h-4 w-4 shrink-0',
                      plan.limits.allowMaterials ? 'text-brand-300' : 'text-slate-600',
                    )}
                  />
                  <span className={plan.limits.allowMaterials ? '' : 'text-slate-500'}>
                    {plan.limits.allowMaterials
                      ? t('Reference material analysis')
                      : t('Reference materials not included')}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className={cn(
                      'mt-0.5 h-4 w-4 shrink-0',
                      plan.limits.allowCommunityShare ? 'text-brand-300' : 'text-slate-600',
                    )}
                  />
                  <span className={plan.limits.allowCommunityShare ? '' : 'text-slate-500'}>
                    {plan.limits.allowCommunityShare
                      ? t('Publish to the shared library')
                      : t('Shared library publishing not included')}
                  </span>
                </li>
              </ul>
              <button
                type="button"
                disabled={isCurrent || Boolean(busyPlan)}
                onClick={() => beginCheckout(plan)}
                className={cn(
                  'focus-ring mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:cursor-default disabled:opacity-60',
                  isCurrent
                    ? 'border border-[var(--line)] bg-[var(--surface-faint)] text-slate-300'
                    : featured
                      ? 'btn-primary text-white'
                      : 'border border-[var(--line)] bg-[var(--surface-faint)] text-slate-100 hover:bg-[var(--surface-hover)]',
                )}
              >
                {busyPlan === plan.id ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {isCurrent
                  ? t('Current plan')
                  : user
                    ? t('Choose {plan}', { plan: displayName })
                    : t('Create an account to subscribe')}
              </button>
            </div>
          );
        })}
      </div>

      <p className="mt-6 text-center text-xs leading-5 text-slate-500">
        {t('Quotas reset at the start of each month. Unused AI tokens do not roll over.')}
      </p>
      <p className="mt-2 text-center text-xs leading-5 text-slate-500">
        {t('Need details about your usage?')}{' '}
        <Link to={user ? '/billing' : '/'} className="text-brand-300 hover:text-brand-200">
          {t('Go to billing')}
        </Link>
      </p>

      {mockOrder ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-950/80"
            onClick={() => {
              if (!busyPlan) setMockOrder(null);
            }}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('Test payment')}
            className="relative w-full max-w-sm rounded-2xl border border-[var(--line)] bg-[var(--surface-popover)] p-5 shadow-[var(--elev-3)]"
          >
            <button
              type="button"
              aria-label={t('Close')}
              onClick={() => setMockOrder(null)}
              disabled={Boolean(busyPlan)}
              className="focus-ring absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="font-display text-lg font-semibold text-white">{t('Test payment')}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {t('Test payment mode: no real charge will be made.')}
            </p>
            <div className="mt-4 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] p-3 text-sm text-slate-200">
              <div className="flex items-center justify-between gap-3">
                <span>{mockPlan ? planDisplayName(mockPlan, language) : mockOrder.planId}</span>
                <span className="font-semibold text-white">
                  {formatMoney(mockOrder.amountCents, mockOrder.currency, language)}
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={Boolean(busyPlan)}
              onClick={confirmMockPayment}
              className="btn-primary focus-ring mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
            >
              {busyPlan ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {t('Pay now (test)')}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
