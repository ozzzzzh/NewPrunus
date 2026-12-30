import { getDb, newId, runInTransaction } from './db.mjs';
import { getEntitlement } from './billing.mjs';

const RESERVATION_TTL_MS = 20 * 60 * 1000;

export class QuotaError extends Error {
  constructor(message, { code = 'quota_exceeded', status = 402 } = {}) {
    super(message);
    this.name = 'QuotaError';
    this.code = code;
    this.status = status;
  }
}

export function periodStartFor(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)).toISOString();
}

export function periodEndFor(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)).toISOString();
}

function ensureUsageRow(db, userId, periodStart) {
  db.prepare(
    `INSERT OR IGNORE INTO usage_periods (user_id, period_start, tokens_used, courses_used)
     VALUES (?, ?, 0, 0)`,
  ).run(userId, periodStart);
}

function cleanupStaleReservations(db, now = new Date()) {
  const cutoff = new Date(now.getTime() - RESERVATION_TTL_MS).toISOString();
  db.prepare('DELETE FROM usage_reservations WHERE created_at < ?').run(cutoff);
}

export function getUsageSummary(userId, now = new Date()) {
  const db = getDb();
  const { plan } = getEntitlement(userId, now);
  const periodStart = periodStartFor(now);
  const periodEnd = periodEndFor(now);
  cleanupStaleReservations(db, now);
  ensureUsageRow(db, userId, periodStart);
  const row = db
    .prepare('SELECT tokens_used, courses_used FROM usage_periods WHERE user_id = ? AND period_start = ?')
    .get(userId, periodStart);
  const reservations = db
    .prepare(
      `SELECT COALESCE(SUM(tokens), 0) AS tokens, COALESCE(SUM(course_charge), 0) AS courses
       FROM usage_reservations WHERE user_id = ? AND period_start = ?`,
    )
    .get(userId, periodStart);
  const tokensUsed = Number(row?.tokens_used ?? 0);
  const coursesUsed = Number(row?.courses_used ?? 0);
  const tokensReserved = Number(reservations?.tokens ?? 0);
  const coursesReserved = Number(reservations?.courses ?? 0);
  const tokenLimit = plan.limits.tokensPerMonth;
  const courseLimit = plan.limits.coursesPerMonth;
  return {
    periodStart,
    periodEnd,
    tokensUsed,
    tokensReserved,
    tokenLimit,
    tokensRemaining: Math.max(0, tokenLimit - tokensUsed - tokensReserved),
    coursesUsed,
    coursesReserved,
    courseLimit,
    coursesRemaining: Math.max(0, courseLimit - coursesUsed - coursesReserved),
  };
}

export function reserveUsage(
  userId,
  plan,
  { operation, tokens = 0, courseCharge = 0 },
  now = new Date(),
) {
  const db = getDb();
  const periodStart = periodStartFor(now);
  cleanupStaleReservations(db, now);
  return runInTransaction(db, () => {
    ensureUsageRow(db, userId, periodStart);
    const row = db
      .prepare('SELECT tokens_used, courses_used FROM usage_periods WHERE user_id = ? AND period_start = ?')
      .get(userId, periodStart);
    const reserved = db
      .prepare(
        `SELECT COALESCE(SUM(tokens), 0) AS tokens, COALESCE(SUM(course_charge), 0) AS courses
         FROM usage_reservations WHERE user_id = ? AND period_start = ?`,
      )
      .get(userId, periodStart);
    const tokensInUse = Number(row?.tokens_used ?? 0) + Number(reserved?.tokens ?? 0);
    const coursesInUse = Number(row?.courses_used ?? 0) + Number(reserved?.courses ?? 0);
    if (courseCharge > 0 && coursesInUse + courseCharge > plan.limits.coursesPerMonth) {
      throw new QuotaError(
        'You have used all courses in this month’s plan. Upgrade your plan or wait for the next period.',
        { code: 'course_limit_reached', status: 402 },
      );
    }
    if (tokens > 0 && tokensInUse + tokens > plan.limits.tokensPerMonth) {
      throw new QuotaError(
        'Your monthly AI token quota is used up. Upgrade your plan or wait for the next period.',
        { code: 'quota_exceeded', status: 402 },
      );
    }
    const id = newId('usage');
    db.prepare(
      `INSERT INTO usage_reservations (id, user_id, period_start, tokens, course_charge, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(id, userId, periodStart, Math.max(0, Math.round(tokens)), Math.max(0, courseCharge), now.toISOString());
    return { id, userId, periodStart, tokens: Math.max(0, Math.round(tokens)), courseCharge, operation };
  });
}

export function summarizeUsageCalls(calls = []) {
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheHitTokens = 0;
  let estimated = false;
  let model = null;
  for (const call of calls) {
    inputTokens += Number(call?.inputTokens ?? 0);
    outputTokens += Number(call?.outputTokens ?? 0);
    cacheHitTokens += Number(call?.cacheHitTokens ?? 0);
    if (call?.estimated) estimated = true;
    if (!model && call?.model) model = call.model;
  }
  return {
    inputTokens,
    outputTokens,
    cacheHitTokens,
    totalTokens: inputTokens + outputTokens,
    estimated,
    model,
    providerCalls: calls.length,
  };
}

export function settleUsage({
  reservation,
  status = 'success',
  calls = [],
  errorCode = null,
  durationMs = null,
  countCourse = false,
}) {
  const db = getDb();
  const summary = summarizeUsageCalls(calls);
  return runInTransaction(db, () => {
    if (reservation?.id) {
      db.prepare('DELETE FROM usage_reservations WHERE id = ?').run(reservation.id);
    }
    const userId = reservation?.userId;
    if (!userId) return summary;
    const periodStart = reservation.periodStart;
    ensureUsageRow(db, userId, periodStart);
    const addCourse = countCourse && status === 'success' ? Number(reservation.courseCharge ?? 0) : 0;
    db.prepare(
      `UPDATE usage_periods
       SET tokens_used = tokens_used + ?, courses_used = courses_used + ?
       WHERE user_id = ? AND period_start = ?`,
    ).run(summary.totalTokens, addCourse, userId, periodStart);
    db.prepare(
      `INSERT INTO llm_usage (
        id, user_id, period_start, operation, model, input_tokens, output_tokens,
        cache_hit_tokens, total_tokens, estimated, status, error_code,
        course_charge, provider_calls, duration_ms, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      newId('llm'),
      userId,
      periodStart,
      reservation.operation ?? 'unknown',
      summary.model,
      summary.inputTokens,
      summary.outputTokens,
      summary.cacheHitTokens,
      summary.totalTokens,
      summary.estimated ? 1 : 0,
      status,
      errorCode,
      addCourse,
      summary.providerCalls,
      Number.isFinite(durationMs) ? Math.round(durationMs) : null,
      new Date().toISOString(),
    );
    return summary;
  });
}
