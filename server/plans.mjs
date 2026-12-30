export const PLAN_IDS = ['free', 'basic', 'pro'];

const PLAN_DEFINITIONS = [
  {
    id: 'free',
    name: 'Free',
    nameZh: '免费版',
    priceCents: 0,
    currency: 'CNY',
    interval: 'month',
    limits: {
      coursesPerMonth: 1,
      tokensPerMonth: 300_000,
      maxConcurrent: 1,
      allowMaterials: false,
      allowCommunityShare: false,
    },
  },
  {
    id: 'basic',
    name: 'Basic',
    nameZh: '基础版',
    priceCents: 2900,
    currency: 'CNY',
    interval: 'month',
    limits: {
      coursesPerMonth: 10,
      tokensPerMonth: 3_000_000,
      maxConcurrent: 2,
      allowMaterials: true,
      allowCommunityShare: true,
    },
  },
  {
    id: 'pro',
    name: 'Pro',
    nameZh: '专业版',
    priceCents: 5900,
    currency: 'CNY',
    interval: 'month',
    limits: {
      coursesPerMonth: 30,
      tokensPerMonth: 8_000_000,
      maxConcurrent: 3,
      allowMaterials: true,
      allowCommunityShare: true,
    },
  },
];

function envPriceCents(planId, fallback) {
  const raw = process.env[`PLAN_${planId.toUpperCase()}_PRICE_CENTS`];
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : fallback;
}

export function getPlans() {
  return PLAN_DEFINITIONS.map((plan) => ({
    ...plan,
    priceCents: plan.priceCents === 0 ? 0 : envPriceCents(plan.id, plan.priceCents),
    limits: { ...plan.limits },
  }));
}

export function getPlan(planId) {
  return getPlans().find((plan) => plan.id === planId) ?? getPlans()[0];
}

export function getPaidPlans() {
  return getPlans().filter((plan) => plan.priceCents > 0);
}

export function planPriceCents(planId) {
  return getPlan(planId).priceCents;
}

export function priceIdForPlan(planId) {
  if (planId === 'basic') return process.env.STRIPE_PRICE_BASIC || '';
  if (planId === 'pro') return process.env.STRIPE_PRICE_PRO || '';
  return '';
}

export function planIdForPriceId(priceId) {
  if (!priceId) return null;
  if (priceId === process.env.STRIPE_PRICE_BASIC) return 'basic';
  if (priceId === process.env.STRIPE_PRICE_PRO) return 'pro';
  return null;
}
