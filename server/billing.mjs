import { createHmac, timingSafeEqual } from 'node:crypto';
import { getDb, newId, parseJsonColumn, runInTransaction } from './db.mjs';
import {
  getPlan,
  planIdForPriceId,
  planPriceCents,
  priceIdForPlan,
} from './plans.mjs';

export const PAID_PLAN_IDS = new Set(['basic', 'pro']);

export class BillingError extends Error {
  constructor(message, { code = 'billing_error', status = 400 } = {}) {
    super(message);
    this.name = 'BillingError';
    this.code = code;
    this.status = status;
  }
}

export function billingMode() {
  const value = (process.env.BILLING_MODE ?? 'disabled').trim().toLowerCase();
  if (value === 'mock' || value === 'stripe') return value;
  return 'disabled';
}

export function addDays(date, days) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export function addMonths(date, months) {
  const next = new Date(date.getTime());
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next;
}

const ACTIVE_STATUSES = new Set(['active', 'trialing', 'past_due']);

export function getActiveSubscription(userId, now = new Date()) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT * FROM subscriptions
       WHERE user_id = ? AND status IN ('active', 'trialing', 'past_due')
       ORDER BY created_at DESC`,
    )
    .all(userId);
  const iso = now.toISOString();
  return rows.find((row) => ACTIVE_STATUSES.has(row.status) && row.current_period_end > iso) ?? null;
}

export function getEntitlement(userId, now = new Date()) {
  const subscription = userId ? getActiveSubscription(userId, now) : null;
  return {
    plan: getPlan(subscription?.plan_id ?? 'free'),
    subscription: subscription ? publicSubscription(subscription) : null,
  };
}

export function publicSubscription(row) {
  if (!row) return null;
  return {
    id: row.id,
    planId: row.plan_id,
    status: row.status,
    provider: row.provider,
    currentPeriodStart: row.current_period_start,
    currentPeriodEnd: row.current_period_end,
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function publicOrder(row) {
  return {
    id: row.id,
    planId: row.plan_id,
    provider: row.provider,
    amountCents: row.amount_cents,
    currency: row.currency,
    status: row.status,
    createdAt: row.created_at,
    paidAt: row.paid_at ?? null,
  };
}

function insertSubscriptionRow(db, values) {
  const now = new Date().toISOString();
  const id = values.id ?? newId('sub');
  db.prepare(
    `INSERT INTO subscriptions (
      id, user_id, plan_id, status, provider, provider_customer_id,
      provider_subscription_id, current_period_start, current_period_end,
      cancel_at_period_end, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    values.userId,
    values.planId,
    values.status ?? 'active',
    values.provider,
    values.providerCustomerId ?? null,
    values.providerSubscriptionId ?? null,
    values.currentPeriodStart ?? now,
    values.currentPeriodEnd,
    values.cancelAtPeriodEnd ? 1 : 0,
    values.createdAt ?? now,
    now,
  );
  return id;
}

function supersedeActiveSubscriptions(db, userId, nowIso) {
  db.prepare(
    `UPDATE subscriptions
     SET status = 'superseded', cancel_at_period_end = 1, updated_at = ?
     WHERE user_id = ? AND status IN ('active', 'trialing', 'past_due')`,
  ).run(nowIso, userId);
}

export function activateSubscription({
  userId,
  planId,
  provider,
  providerCustomerId = null,
  providerSubscriptionId = null,
  periodStart = new Date(),
  periodEnd,
  replaceExisting = true,
  status = 'active',
}) {
  const db = getDb();
  return runInTransaction(db, () => {
    const nowIso = new Date().toISOString();
    if (replaceExisting) supersedeActiveSubscriptions(db, userId, nowIso);
    const end = periodEnd ?? addMonths(periodStart, 1);
    return insertSubscriptionRow(db, {
      userId,
      planId,
      provider,
      providerCustomerId,
      providerSubscriptionId,
      currentPeriodStart: periodStart.toISOString(),
      currentPeriodEnd: end.toISOString(),
      status,
      createdAt: nowIso,
    });
  });
}

export function cancelActiveSubscription(userId) {
  const db = getDb();
  const result = db
    .prepare(
      `UPDATE subscriptions
       SET cancel_at_period_end = 1, updated_at = ?
       WHERE user_id = ? AND status IN ('active', 'trialing', 'past_due')`,
    )
    .run(new Date().toISOString(), userId);
  if (!result.changes) {
    throw new BillingError('There is no active subscription to cancel.', {
      code: 'no_active_subscription',
      status: 409,
    });
  }
}

export function recordOrder({
  userId,
  planId,
  provider,
  amountCents = planPriceCents(planId),
  currency = 'CNY',
  providerSessionId = null,
  status = 'pending',
}) {
  const db = getDb();
  const id = newId('order');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO orders (
      id, user_id, plan_id, provider, provider_session_id,
      amount_cents, currency, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, planId, provider, providerSessionId, amountCents, currency, status, now);
  return db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
}

export function listOrders(userId, limit = 20) {
  return getDb()
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
    .all(userId, limit)
    .map(publicOrder);
}

export function completeMockOrder(userId, orderId) {
  const db = getDb();
  if (billingMode() !== 'mock') {
    throw new BillingError('Mock checkout is not enabled.', {
      code: 'billing_disabled',
      status: 403,
    });
  }
  return runInTransaction(db, () => {
    const order = db
      .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
      .get(orderId, userId);
    if (!order) {
      throw new BillingError('That order could not be found.', {
        code: 'order_not_found',
        status: 404,
      });
    }
    if (order.status === 'paid') {
      return getActiveSubscription(userId);
    }
    if (order.status !== 'pending') {
      throw new BillingError('That order can no longer be paid.', {
        code: 'order_not_pending',
        status: 409,
      });
    }
    const now = new Date();
    const nowIso = now.toISOString();
    db.prepare("UPDATE orders SET status = 'paid', paid_at = ? WHERE id = ?").run(nowIso, orderId);
    supersedeActiveSubscriptions(db, userId, nowIso);
    insertSubscriptionRow(db, {
      userId,
      planId: order.plan_id,
      provider: 'mock',
      currentPeriodStart: nowIso,
      currentPeriodEnd: addMonths(now, 1).toISOString(),
      status: 'active',
      createdAt: nowIso,
    });
    return getActiveSubscription(userId);
  });
}

/* ------------------------------- Stripe ---------------------------------- */

const STRIPE_API = 'https://api.stripe.com/v1';

function stripeKey() {
  return (process.env.STRIPE_SECRET_KEY ?? '').trim();
}

export function stripeConfigured() {
  return Boolean(stripeKey());
}

async function stripeRequest(path, { method = 'POST', body, idempotencyKey } = {}) {
  const key = stripeKey();
  if (!key) {
    throw new BillingError('Stripe is not configured.', {
      code: 'billing_not_configured',
      status: 503,
    });
  }
  const headers = {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/x-www-form-urlencoded',
    Accept: 'application/json',
  };
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  let response;
  try {
    response = await fetch(`${STRIPE_API}${path}`, {
      method,
      headers,
      ...(body ? { body } : {}),
    });
  } catch {
    throw new BillingError('Could not reach the payment provider.', {
      code: 'billing_unavailable',
      status: 502,
    });
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new BillingError(
      typeof data?.error?.message === 'string'
        ? data.error.message
        : `Payment provider error (HTTP ${response.status}).`,
      { code: 'billing_provider_error', status: 502 },
    );
  }
  return data;
}

export async function createStripeCheckoutSession({ user, planId, origin }) {
  const priceId = priceIdForPlan(planId);
  if (!stripeConfigured() || !priceId) {
    throw new BillingError('Stripe checkout is not configured for this plan.', {
      code: 'billing_not_configured',
      status: 503,
    });
  }
  const successUrl = `${origin}/billing?checkout=success&session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = `${origin}/pricing?checkout=cancelled`;
  const params = new URLSearchParams();
  params.set('mode', 'subscription');
  params.set('line_items[0][price]', priceId);
  params.set('line_items[0][quantity]', '1');
  params.set('success_url', successUrl);
  params.set('cancel_url', cancelUrl);
  params.set('customer_email', user.email);
  params.set('client_reference_id', user.id);
  params.set('metadata[user_id]', user.id);
  params.set('metadata[plan_id]', planId);
  params.set('subscription_data[metadata][user_id]', user.id);
  params.set('subscription_data[metadata][plan_id]', planId);
  const session = await stripeRequest('/checkout/sessions', {
    body: params.toString(),
    idempotencyKey: newId('checkout'),
  });
  if (!session?.url) {
    throw new BillingError('The payment provider did not return a checkout URL.', {
      code: 'billing_bad_response',
      status: 502,
    });
  }
  recordOrder({
    userId: user.id,
    planId,
    provider: 'stripe',
    amountCents: planPriceCents(planId),
    status: 'pending',
    providerSessionId: session.id ?? null,
  });
  return session.url;
}

export async function createStripePortalSession({ user, origin }) {
  if (!stripeConfigured()) {
    throw new BillingError('Stripe is not configured.', {
      code: 'billing_not_configured',
      status: 503,
    });
  }
  const db = getDb();
  const row = db
    .prepare(
      `SELECT provider_customer_id FROM subscriptions
       WHERE user_id = ? AND provider = 'stripe' AND provider_customer_id IS NOT NULL
       ORDER BY created_at DESC LIMIT 1`,
    )
    .get(user.id);
  if (!row?.provider_customer_id) {
    throw new BillingError('There is no Stripe customer for this account.', {
      code: 'billing_customer_missing',
      status: 409,
    });
  }
  const params = new URLSearchParams();
  params.set('customer', row.provider_customer_id);
  params.set('return_url', `${origin}/billing`);
  const session = await stripeRequest('/billing_portal/sessions', { body: params.toString() });
  return session.url;
}

export function verifyStripeSignature(rawBody, header, secret, toleranceSeconds = 300) {
  if (!header || !secret) return false;
  const parts = String(header)
    .split(',')
    .map((part) => part.trim().split('='))
    .filter((pair) => pair.length === 2);
  const timestamp = Number(parts.find(([key]) => key === 't')?.[1]);
  const signatures = parts.filter(([key]) => key === 'v1').map(([, value]) => value);
  if (!Number.isFinite(timestamp) || signatures.length === 0) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - timestamp);
  if (age > toleranceSeconds) return false;
  const expected = createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`, 'utf8')
    .digest('hex');
  const expectedBuffer = Buffer.from(expected, 'utf8');
  return signatures.some((signature) => {
    const candidate = Buffer.from(signature, 'utf8');
    return candidate.length === expectedBuffer.length && timingSafeEqual(candidate, expectedBuffer);
  });
}

async function fetchStripeSubscription(subscriptionId) {
  const subscription = await stripeRequest(
    `/subscriptions/${encodeURIComponent(subscriptionId)}`,
    { method: 'GET' },
  );
  return subscription;
}

function stripePeriod(subscription) {
  const now = new Date();
  const start = Number(subscription?.current_period_start)
    ? new Date(Number(subscription.current_period_start) * 1000)
    : now;
  const end = Number(subscription?.current_period_end)
    ? new Date(Number(subscription.current_period_end) * 1000)
    : addMonths(now, 1);
  return { start, end };
}

function stripePriceId(subscription) {
  return subscription?.items?.data?.[0]?.price?.id ?? null;
}

function stripeStatus(subscription) {
  const status = String(subscription?.status ?? 'active');
  return ACTIVE_STATUSES.has(status) || ['canceled', 'unpaid', 'incomplete', 'incomplete_expired', 'paused'].includes(status)
    ? status
    : 'active';
}

async function processStripeEvent(event) {
  const db = getDb();
  const key = `stripe:${event.id}`;
  const already = db.prepare('SELECT id FROM payment_events WHERE id = ?').get(key);
  if (already) return { duplicate: true };

  const object = event.data?.object ?? {};
  if (event.type === 'checkout.session.completed') {
    const userId = object.metadata?.user_id || object.client_reference_id;
    const planId = object.metadata?.plan_id;
    if (userId && PAID_PLAN_IDS.has(planId)) {
      const order = db
        .prepare('SELECT * FROM orders WHERE provider_session_id = ?')
        .get(object.id);
      if (order) {
        db.prepare("UPDATE orders SET status = 'paid', paid_at = ? WHERE id = ?").run(
          new Date().toISOString(),
          order.id,
        );
      }
      const subscriptionId = typeof object.subscription === 'string' ? object.subscription : null;
      let subscription = null;
      if (subscriptionId) {
        try {
          subscription = await fetchStripeSubscription(subscriptionId);
        } catch {
          subscription = null;
        }
      }
      const periods = subscription
        ? stripePeriod(subscription)
        : { start: new Date(), end: addMonths(new Date(), 1) };
      activateSubscription({
        userId,
        planId,
        provider: 'stripe',
        providerCustomerId: typeof object.customer === 'string' ? object.customer : null,
        providerSubscriptionId: subscriptionId,
        periodStart: periods.start,
        periodEnd: periods.end,
        replaceExisting: true,
      });
    }
  } else if (
    event.type === 'customer.subscription.updated' ||
    event.type === 'customer.subscription.deleted' ||
    event.type === 'customer.subscription.created'
  ) {
    const subscriptionId = typeof object.id === 'string' ? object.id : null;
    if (subscriptionId) {
      const existing = db
        .prepare('SELECT * FROM subscriptions WHERE provider_subscription_id = ?')
        .get(subscriptionId);
      const userId = existing?.user_id || object.metadata?.user_id;
      const planId =
        planIdForPriceId(stripePriceId(object)) ||
        (PAID_PLAN_IDS.has(object.metadata?.plan_id) ? object.metadata.plan_id : null);
      if (userId && planId) {
        const periods = stripePeriod(object);
        const status = event.type === 'customer.subscription.deleted' ? 'canceled' : stripeStatus(object);
        if (existing) {
          db.prepare(
            `UPDATE subscriptions
             SET plan_id = ?, status = ?, provider_customer_id = COALESCE(?, provider_customer_id),
                 current_period_start = ?, current_period_end = ?,
                 cancel_at_period_end = ?, updated_at = ?
             WHERE id = ?`,
          ).run(
            planId,
            status,
            typeof object.customer === 'string' ? object.customer : null,
            periods.start.toISOString(),
            periods.end.toISOString(),
            object.cancel_at_period_end ? 1 : 0,
            new Date().toISOString(),
            existing.id,
          );
        } else {
          activateSubscription({
            userId,
            planId,
            provider: 'stripe',
            providerCustomerId: typeof object.customer === 'string' ? object.customer : null,
            providerSubscriptionId: subscriptionId,
            periodStart: periods.start,
            periodEnd: periods.end,
            replaceExisting: true,
            status,
          });
        }
      }
    }
  } else if (event.type === 'invoice.payment_failed') {
    const subscriptionId = typeof object.subscription === 'string' ? object.subscription : null;
    if (subscriptionId) {
      db.prepare(
        `UPDATE subscriptions SET status = 'past_due', updated_at = ?
         WHERE provider_subscription_id = ?`,
      ).run(new Date().toISOString(), subscriptionId);
    }
  }

  db.prepare(
    'INSERT OR IGNORE INTO payment_events (id, provider, type, processed_at) VALUES (?, ?, ?, ?)',
  ).run(key, 'stripe', String(event.type ?? 'unknown'), new Date().toISOString());
  return { duplicate: false };
}

export async function handleStripeWebhook(rawBody, signatureHeader) {
  const secret = (process.env.STRIPE_WEBHOOK_SECRET ?? '').trim();
  if (!secret) {
    throw new BillingError('Stripe webhook is not configured.', {
      code: 'billing_not_configured',
      status: 503,
    });
  }
  if (!verifyStripeSignature(rawBody, signatureHeader, secret)) {
    throw new BillingError('Invalid payment webhook signature.', {
      code: 'invalid_signature',
      status: 400,
    });
  }
  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    throw new BillingError('Invalid payment webhook payload.', {
      code: 'invalid_payload',
      status: 400,
    });
  }
  return processStripeEvent(event);
}

export function getOrder(orderId) {
  return getDb().prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
}

export function parseOrderJson(raw) {
  return parseJsonColumn(raw, null);
}
