import { randomBytes } from 'node:crypto';
import { getDb, parseJsonColumn } from './db.mjs';
import {
  AuthError,
  authenticateUser,
  clearSession,
  consumeEmailToken,
  createEmailToken,
  createSession,
  createUser,
  deleteAccount,
  findUserByEmail,
  findUserById,
  getSessionUser,
  hashPassword,
  invalidateUserSessions,
  normalizeEmail,
  publicUser,
  validateName,
  validatePassword,
  verifyPassword,
} from './auth.mjs';
import {
  BillingError,
  billingMode,
  cancelActiveSubscription,
  completeMockOrder,
  createStripeCheckoutSession,
  createStripePortalSession,
  getEntitlement,
  handleStripeWebhook,
  listOrders,
  recordOrder,
} from './billing.mjs';
import { getPlan, getPlans } from './plans.mjs';
import { getUsageSummary } from './usage.mjs';
import {
  emailDeliveryConfigured,
  requireEmailVerification,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from './email.mjs';
import { clientIp, rateLimit } from './rate-limit.mjs';

const MAX_AUTH_BODY_BYTES = 64 * 1024;
const MAX_DATA_BODY_BYTES = 6 * 1024 * 1024;
const MAX_WEBHOOK_BODY_BYTES = 1024 * 1024;

class HttpError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

class BodyError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'BodyError';
    this.status = status;
  }
}

function getPathname(req) {
  try {
    return new URL(req.url ?? '/', 'http://localhost').pathname;
  } catch {
    return '/';
  }
}

function sendJson(res, status, payload, headers = {}) {
  if (res.writableEnded || res.headersSent) return;
  res.statusCode = status;
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(payload));
}

function sendError(res, status, code, message, headers = {}) {
  sendJson(res, status, { error: { code, message } }, headers);
}

function readRawBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > maxBytes) {
      req.resume();
      reject(new BodyError('Request body is too large.', 413));
      return;
    }
    let settled = false;
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      if (settled) return;
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.length;
      if (size > maxBytes) {
        settled = true;
        reject(new BodyError('Request body is too large.', 413));
        req.removeAllListeners('data');
        req.removeAllListeners('end');
        req.resume();
        return;
      }
      chunks.push(buffer);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', () => {
      if (settled) return;
      settled = true;
      reject(new BodyError('Could not read the request body.', 400));
    });
    req.on('aborted', () => {
      if (settled) return;
      settled = true;
      reject(new BodyError('Request was aborted.', 400));
    });
  });
}

async function readJsonBody(req, maxBytes = MAX_AUTH_BODY_BYTES) {
  const raw = await readRawBody(req, maxBytes);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new BodyError('Request body must be a JSON object.', 400);
    }
    return parsed;
  } catch (error) {
    if (error instanceof BodyError) throw error;
    throw new BodyError('Request body must be valid JSON.', 400);
  }
}

function requestOrigin(req) {
  const configured = (process.env.APP_ORIGIN ?? '').trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall through to the request host.
    }
  }
  const proto = (req.headers['x-forwarded-proto'] ?? 'http')
    .split(',')[0]
    .trim();
  return `${proto}://${req.headers.host ?? 'localhost'}`;
}

function allowedOrigins(req) {
  const set = new Set();
  const configured = (process.env.APP_ORIGIN ?? '').trim();
  if (configured) {
    try {
      set.add(new URL(configured).origin);
    } catch {
      // Ignore malformed origin configuration.
    }
  }
  const proto = (req.headers['x-forwarded-proto'] ?? 'http').split(',')[0].trim();
  if (req.headers.host) set.add(`${proto}://${req.headers.host}`);
  return set;
}

function enforceSameOrigin(req) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method ?? '')) return;
  const origin = req.headers.origin;
  if (!origin) return;
  if (!allowedOrigins(req).has(origin)) {
    throw new HttpError(403, 'csrf_failed', 'Cross-site request blocked.');
  }
}

function enforceRateLimit(req, res, bucket, limit, windowMs) {
  const result = rateLimit(`${bucket}:${clientIp(req)}`, { limit, windowMs });
  if (result.allowed) return true;
  sendError(
    res,
    429,
    'rate_limited',
    'Too many requests. Try again in a moment.',
    { 'Retry-After': String(result.retryAfterSeconds) },
  );
  return false;
}

function requireUser(req) {
  const user = getSessionUser(req);
  if (!user) throw new HttpError(401, 'auth_required', 'Sign in to continue.');
  return user;
}

function validateUserDataPayload(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new HttpError(400, 'invalid_data', 'Data must be an object.');
  }
  if (!Array.isArray(data.items) || !Array.isArray(data.activity)) {
    throw new HttpError(400, 'invalid_data', 'Data must contain items and activity arrays.');
  }
  const serialized = JSON.stringify(data);
  if (Buffer.byteLength(serialized, 'utf8') > 5 * 1024 * 1024) {
    throw new HttpError(413, 'data_too_large', 'Workspace data is too large.');
  }
  return serialized;
}

function buildOverview(user) {
  const entitlement = user ? getEntitlement(user.id) : { plan: getPlan('free'), subscription: null };
  const usage = user ? getUsageSummary(user.id) : null;
  return {
    user: publicUser(user),
    plan: entitlement.plan,
    subscription: entitlement.subscription,
    usage,
    plans: getPlans(),
    billingMode: billingMode(),
    emailConfigured: emailDeliveryConfigured(),
    requireEmailVerification: requireEmailVerification(),
    stripeConfigured: Boolean((process.env.STRIPE_SECRET_KEY ?? '').trim()),
    orders: user ? listOrders(user.id) : [],
  };
}

function canCheckout(user) {
  if (requireEmailVerification() && !user.email_verified) {
    throw new HttpError(
      403,
      'email_not_verified',
      'Verify your email before starting a subscription.',
    );
  }
}

async function sendMailSafely(send) {
  try {
    return await send();
  } catch (error) {
    console.warn('[account-api] email delivery failed:', error?.message ?? error);
    return { delivered: false, error: 'exception' };
  }
}

async function handleRequest(req, res, pathname) {
  const method = req.method ?? 'GET';

  if (pathname === '/api/auth/register') {
    if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    if (!enforceRateLimit(req, res, 'register', 40, 60 * 60 * 1000)) return;
    enforceSameOrigin(req);
    const body = await readJsonBody(req);
    const needsVerification = requireEmailVerification();
    const user = await createUser({
      name: body.name,
      email: body.email,
      password: body.password,
      emailVerified: !needsVerification,
    });
    let verificationToken = null;
    let emailSent = false;
    if (needsVerification) {
      verificationToken = createEmailToken({
        userId: user.id,
        email: user.email,
        kind: 'verify',
        ttlMs: 24 * 60 * 60 * 1000,
      });
      const result = await sendMailSafely(() =>
        sendVerificationEmail({ to: user.email, token: verificationToken }),
      );
      emailSent = Boolean(result?.delivered);
    } else {
      createSession(user.id, req, res);
    }
    sendJson(res, 201, {
      user: publicUser(user),
      requiresVerification: needsVerification,
      ...(needsVerification ? { emailSent } : {}),
      ...(process.env.NODE_ENV !== 'production' && verificationToken
        ? { devVerificationToken: verificationToken }
        : {}),
    });
    return;
  }

  if (pathname === '/api/auth/login') {
    if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    if (!enforceRateLimit(req, res, 'login', 40, 15 * 60 * 1000)) return;
    enforceSameOrigin(req);
    const body = await readJsonBody(req);
    const email = normalizeEmail(body.email);
    const user = await authenticateUser(email, body.password);
    if (!user) {
      throw new HttpError(401, 'invalid_credentials', 'Incorrect email or password. Try again.');
    }
    if (requireEmailVerification() && !user.email_verified) {
      throw new HttpError(403, 'email_not_verified', 'Verify your email before signing in.');
    }
    createSession(user.id, req, res);
    sendJson(res, 200, { user: publicUser(user) });
    return;
  }

  if (pathname === '/api/auth/demo') {
    if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    if ((process.env.DEMO_ACCOUNT_ENABLED ?? '1').trim() === '0') {
      throw new HttpError(403, 'demo_disabled', 'Demo accounts are disabled.');
    }
    if (!enforceRateLimit(req, res, 'demo', 60, 60 * 60 * 1000)) return;
    enforceSameOrigin(req);
    const suffix = randomBytes(12).toString('hex');
    const user = await createUser({
      name: 'Alex Morgan',
      email: `demo+${suffix}@demo.skilltrail.app`,
      password: randomBytes(24).toString('base64url'),
      emailVerified: true,
    });
    createSession(user.id, req, res);
    sendJson(res, 201, { user: publicUser(user) });
    return;
  }

  if (pathname === '/api/auth/logout') {
    if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    clearSession(req, res);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (pathname === '/api/auth/me') {
    if (method !== 'GET') throw new HttpError(405, 'method_not_allowed', 'Use GET for this endpoint.');
    sendJson(res, 200, { user: publicUser(getSessionUser(req)) });
    return;
  }

  if (pathname === '/api/auth/verify-email') {
    if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    enforceSameOrigin(req);
    const body = await readJsonBody(req);
    const row = consumeEmailToken(body.token, 'verify');
    if (!row?.user_id) {
      throw new HttpError(400, 'invalid_token', 'That verification link is invalid or expired.');
    }
    getDb()
      .prepare('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?')
      .run(new Date().toISOString(), row.user_id);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (pathname === '/api/auth/resend-verification') {
    if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    if (!enforceRateLimit(req, res, 'resend-verification', 10, 60 * 60 * 1000)) return;
    enforceSameOrigin(req);
    const body = await readJsonBody(req);
    const sessionUser = getSessionUser(req);
    const user =
      sessionUser ||
      (typeof body.email === 'string' && body.email.trim()
        ? findUserByEmail(normalizeEmail(body.email))
        : null);
    if (user && !user.email_verified) {
      const token = createEmailToken({
        userId: user.id,
        email: user.email,
        kind: 'verify',
        ttlMs: 24 * 60 * 60 * 1000,
      });
      const result = await sendMailSafely(() =>
        sendVerificationEmail({ to: user.email, token }),
      );
      sendJson(res, 200, { ok: true, ...(emailDeliveryConfigured() ? { sent: Boolean(result?.delivered) } : {}) });
      return;
    }
    sendJson(res, 200, { ok: true, ...(emailDeliveryConfigured() ? { sent: false } : {}) });
    return;
  }

  if (pathname === '/api/auth/forgot-password') {
    if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    if (!enforceRateLimit(req, res, 'forgot-password', 10, 60 * 60 * 1000)) return;
    enforceSameOrigin(req);
    const body = await readJsonBody(req);
    const email = normalizeEmail(body.email);
    if (email) {
      const user = findUserByEmail(email);
      if (user) {
        const token = createEmailToken({
          userId: user.id,
          email: user.email,
          kind: 'reset',
          ttlMs: 60 * 60 * 1000,
        });
        await sendMailSafely(() => sendPasswordResetEmail({ to: user.email, token }));
      }
    }
    sendJson(res, 200, {
      ok: true,
      message: 'If an account exists for that email, a reset link has been sent.',
    });
    return;
  }

  if (pathname === '/api/auth/reset-password') {
    if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    enforceSameOrigin(req);
    const body = await readJsonBody(req);
    const password = validatePassword(body.password);
    const row = consumeEmailToken(body.token, 'reset');
    if (!row?.user_id) {
      throw new HttpError(400, 'invalid_token', 'That reset link is invalid or expired.');
    }
    const passwordHash = await hashPassword(password);
    getDb()
      .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
      .run(passwordHash, new Date().toISOString(), row.user_id);
    invalidateUserSessions(row.user_id);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (pathname === '/api/auth/delete-account') {
    if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    enforceSameOrigin(req);
    const user = requireUser(req);
    const body = await readJsonBody(req);
    const valid = await verifyPassword(body.password, user.password_hash);
    if (!valid) {
      throw new HttpError(401, 'invalid_credentials', 'Incorrect password.');
    }
    deleteAccount(user.id);
    clearSession(req, res);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (pathname === '/api/account/overview') {
    if (method !== 'GET') throw new HttpError(405, 'method_not_allowed', 'Use GET for this endpoint.');
    sendJson(res, 200, buildOverview(getSessionUser(req)));
    return;
  }

  if (pathname === '/api/account/profile') {
    if (method !== 'PATCH') throw new HttpError(405, 'method_not_allowed', 'Use PATCH for this endpoint.');
    enforceSameOrigin(req);
    const user = requireUser(req);
    const body = await readJsonBody(req);
    const updates = [];
    const values = [];
    if (body.name !== undefined) {
      updates.push('name = ?');
      values.push(validateName(body.name));
    }
    if (body.avatar !== undefined) {
      let avatar = null;
      if (typeof body.avatar === 'string' && body.avatar.trim()) {
        const clean = body.avatar.trim();
        if (!/^[a-z0-9_-]{1,32}$/.test(clean)) {
          throw new HttpError(400, 'invalid_avatar', 'Choose a supported avatar.');
        }
        avatar = clean;
      }
      updates.push('avatar = ?');
      values.push(avatar);
    }
    if (updates.length === 0) {
      throw new HttpError(400, 'invalid_profile', 'Provide a name or avatar to update.');
    }
    updates.push('updated_at = ?');
    values.push(new Date().toISOString(), user.id);
    getDb()
      .prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`)
      .run(...values);
    sendJson(res, 200, { user: publicUser(findUserById(user.id)) });
    return;
  }

  if (pathname === '/api/data') {
    enforceSameOrigin(req);
    const user = requireUser(req);
    const db = getDb();
    if (method === 'GET') {
      const row = db.prepare('SELECT data, version, updated_at FROM user_data WHERE user_id = ?').get(user.id);
      sendJson(res, 200, {
        data: row ? parseJsonColumn(row.data, { items: [], activity: [] }) : { items: [], activity: [] },
        version: row?.version ?? 0,
        updatedAt: row?.updated_at ?? null,
      });
      return;
    }
    if (method === 'PUT') {
      const body = await readJsonBody(req, MAX_DATA_BODY_BYTES);
      const serialized = validateUserDataPayload(body.data);
      const existing = db
        .prepare('SELECT data, version, updated_at FROM user_data WHERE user_id = ?')
        .get(user.id);
      const currentVersion = existing?.version ?? 0;
      if (body.version !== undefined && Number(body.version) !== currentVersion) {
        sendJson(res, 409, {
          error: {
            code: 'version_conflict',
            message: 'Your workspace changed on another device. Merge and retry.',
          },
          data: existing
            ? parseJsonColumn(existing.data, { items: [], activity: [] })
            : { items: [], activity: [] },
          version: currentVersion,
        });
        return;
      }
      const now = new Date().toISOString();
      const nextVersion = currentVersion + 1;
      db.prepare(
        `INSERT INTO user_data (user_id, data, version, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           data = excluded.data,
           version = excluded.version,
           updated_at = excluded.updated_at`,
      ).run(user.id, serialized, nextVersion, now);
      sendJson(res, 200, { version: nextVersion, updatedAt: now });
      return;
    }
    throw new HttpError(405, 'method_not_allowed', 'Use GET or PUT for this endpoint.');
  }

  if (pathname === '/api/billing/plans') {
    if (method !== 'GET') throw new HttpError(405, 'method_not_allowed', 'Use GET for this endpoint.');
    sendJson(res, 200, {
      plans: getPlans(),
      billingMode: billingMode(),
      stripeConfigured: Boolean((process.env.STRIPE_SECRET_KEY ?? '').trim()),
    });
    return;
  }

  if (pathname === '/api/billing/webhook') {
    if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    const raw = await readRawBody(req, MAX_WEBHOOK_BODY_BYTES);
    const result = await handleStripeWebhook(raw, req.headers['stripe-signature']);
    sendJson(res, 200, { received: true, ...result });
    return;
  }

  if (pathname === '/api/billing/checkout') {
    if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    enforceSameOrigin(req);
    const user = requireUser(req);
    canCheckout(user);
    const body = await readJsonBody(req);
    const plan = getPlan(typeof body.planId === 'string' ? body.planId : '');
    if (!plan || plan.priceCents <= 0 || plan.id !== body.planId) {
      throw new HttpError(400, 'invalid_plan', 'Choose a paid plan to continue.');
    }
    const mode = billingMode();
    if (mode === 'mock') {
      const order = recordOrder({
        userId: user.id,
        planId: plan.id,
        provider: 'mock',
        amountCents: plan.priceCents,
        currency: plan.currency,
        status: 'pending',
      });
      sendJson(res, 200, {
        mode: 'mock',
        orderId: order.id,
        planId: plan.id,
        amountCents: order.amount_cents,
        currency: order.currency,
      });
      return;
    }
    if (mode === 'stripe') {
      const url = await createStripeCheckoutSession({
        user,
        planId: plan.id,
        origin: requestOrigin(req),
      });
      sendJson(res, 200, { mode: 'stripe', url });
      return;
    }
    throw new HttpError(503, 'billing_disabled', 'Payments are not enabled yet.');
  }

  if (pathname === '/api/billing/mock/complete') {
    if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    enforceSameOrigin(req);
    const user = requireUser(req);
    canCheckout(user);
    const body = await readJsonBody(req);
    completeMockOrder(user.id, String(body.orderId ?? ''));
    sendJson(res, 200, buildOverview(findUserById(user.id)));
    return;
  }

  if (pathname === '/api/billing/mock/cancel') {
    if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    enforceSameOrigin(req);
    if (billingMode() !== 'mock') {
      throw new HttpError(403, 'billing_disabled', 'Mock billing is not enabled.');
    }
    const user = requireUser(req);
    cancelActiveSubscription(user.id);
    sendJson(res, 200, buildOverview(user));
    return;
  }

  if (pathname === '/api/billing/portal') {
    if (method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST for this endpoint.');
    enforceSameOrigin(req);
    const user = requireUser(req);
    const mode = billingMode();
    if (mode === 'stripe') {
      const url = await createStripePortalSession({ user, origin: requestOrigin(req) });
      sendJson(res, 200, { mode: 'stripe', url });
      return;
    }
    if (mode === 'mock') {
      sendJson(res, 200, { mode: 'mock', url: null });
      return;
    }
    throw new HttpError(503, 'billing_disabled', 'Payments are not enabled yet.');
  }

  throw new HttpError(404, 'not_found', 'Unknown API route.');
}

export function createAccountApiMiddleware() {
  return async function accountApiMiddleware(req, res, next) {
    const pathname = getPathname(req);
    const handled =
      pathname.startsWith('/api/auth/') ||
      pathname.startsWith('/api/account/') ||
      pathname === '/api/data' ||
      pathname.startsWith('/api/billing/');
    if (!handled) {
      if (typeof next === 'function') next();
      return;
    }
    try {
      await handleRequest(req, res, pathname);
    } catch (error) {
      if (error instanceof HttpError) {
        sendJson(
          res,
          error.status,
          {
            error: { code: error.code, message: error.message },
            ...(error.details ? error.details : {}),
          },
        );
        return;
      }
      if (error instanceof AuthError) {
        sendError(res, error.status, error.code, error.message);
        return;
      }
      if (error instanceof BillingError) {
        sendError(res, error.status, error.code, error.message);
        return;
      }
      if (error instanceof BodyError) {
        sendError(res, error.status, 'invalid_request', error.message);
        return;
      }
      console.error('[account-api] unexpected error:', error);
      sendError(res, 500, 'internal_error', 'Unexpected server error.');
    }
  };
}

export function accountApiPlugin() {
  return {
    name: 'skilltrail-account-api',
    configureServer(server) {
      server.middlewares.use(createAccountApiMiddleware());
    },
    configurePreviewServer(server) {
      server.middlewares.use(createAccountApiMiddleware());
    },
  };
}
