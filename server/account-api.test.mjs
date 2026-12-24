import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createAccountApiMiddleware } from './account-api.mjs';
import { createLlmApiMiddleware } from './llm-api.mjs';
import { closeAllDatabases } from './db.mjs';
import { getPlan } from './plans.mjs';
import { QuotaError, getUsageSummary, reserveUsage } from './usage.mjs';

let server;
let providerServer;
let baseUrl;
let tempDir;
let providerPort;

function listen(instance) {
  return new Promise((resolve) => {
    instance.listen(0, '127.0.0.1', () => resolve(instance.address().port));
  });
}

function close(instance) {
  return new Promise((resolve) => {
    instance.close(() => resolve());
    instance.closeAllConnections?.();
  });
}

async function request(path, { method = 'GET', body, cookie } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => null);
  return { response, data, cookie: response.headers.get('set-cookie')?.split(';')[0] ?? null };
}

beforeAll(async () => {
  tempDir = mkdtempSync(join(tmpdir(), 'skilltrail-account-test-'));
  providerServer = createServer(async (req, res) => {
    await new Promise((resolve) => {
      req.on('data', () => {});
      req.on('end', resolve);
    });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        model: 'test-model',
        choices: [{ message: { content: 'Ownership means one value has one owner.' } }],
        usage: { prompt_tokens: 100, completion_tokens: 20 },
      }),
    );
  });
  providerPort = await listen(providerServer);

  Object.assign(process.env, {
    SKILLTRAIL_DB: join(tempDir, 'account-test.sqlite'),
    BILLING_MODE: 'mock',
    LLM_API_KEY: 'integration-key',
    LLM_BASE_URL: `http://127.0.0.1:${providerPort}/v1`,
    LLM_MODEL: 'test-model',
    LLM_JSON_MODE: 'on',
    LLM_TIMEOUT_MS: '5000',
    LLM_MAX_TOKENS: '500',
    LLM_TEMPERATURE: '0.4',
    LLM_EXTRA_HEADERS: '',
    RESEARCH_ENABLED: 'off',
    REQUIRE_EMAIL_VERIFICATION: '0',
  });

  const account = createAccountApiMiddleware();
  const llm = createLlmApiMiddleware();
  server = createServer((req, res) => {
    account(req, res, () => {
      llm(req, res, () => {
        res.statusCode = 404;
        res.end('fallthrough');
      });
    });
  });
  baseUrl = `http://127.0.0.1:${await listen(server)}`;
});

afterAll(async () => {
  await close(server);
  await close(providerServer);
  closeAllDatabases();
  vi.unstubAllEnvs();
  if (tempDir && tempDir.startsWith(tmpdir()) && tempDir.includes('skilltrail-account-test-')) {
    rmSync(tempDir, { recursive: true, force: true });
  }
});

describe('account, data and subscription API', () => {
  it('registers, keeps a session, rejects bad credentials and logs out', async () => {
    const register = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Ada Lovelace', email: 'ada@example.com', password: 'supersecret' },
    });
    expect(register.response.status).toBe(201);
    expect(register.data.user.email).toBe('ada@example.com');
    expect(register.cookie).toContain('st_session=');

    const me = await request('/api/auth/me', { cookie: register.cookie });
    expect(me.data.user.name).toBe('Ada Lovelace');

    const duplicate = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Ada Lovelace', email: 'ada@example.com', password: 'supersecret' },
    });
    expect(duplicate.response.status).toBe(409);
    expect(duplicate.data.error.code).toBe('email_taken');

    const wrong = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'ada@example.com', password: 'wrong-password' },
    });
    expect(wrong.response.status).toBe(401);
    expect(wrong.data.error.code).toBe('invalid_credentials');

    const logout = await request('/api/auth/logout', { method: 'POST', cookie: register.cookie });
    expect(logout.response.status).toBe(200);
    const after = await request('/api/auth/me', { cookie: register.cookie });
    expect(after.data.user).toBeNull();
  });

  it('updates nickname and avatar and returns them in the account overview', async () => {
    const register = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Grace Hopper', email: 'grace@example.com', password: 'supersecret' },
    });
    expect(register.response.status).toBe(201);
    const cookie = register.cookie;

    const invalidAvatar = await request('/api/account/profile', {
      method: 'PATCH',
      cookie,
      body: { avatar: '<script>' },
    });
    expect(invalidAvatar.response.status).toBe(400);
    expect(invalidAvatar.data.error.code).toBe('invalid_avatar');

    const updated = await request('/api/account/profile', {
      method: 'PATCH',
      cookie,
      body: { name: 'Rear Admiral Grace', avatar: 'owl' },
    });
    expect(updated.response.status).toBe(200);
    expect(updated.data.user).toMatchObject({ name: 'Rear Admiral Grace', avatar: 'owl' });

    const overview = await request('/api/account/overview', { cookie });
    expect(overview.data.user).toMatchObject({ name: 'Rear Admiral Grace', avatar: 'owl' });
  });

  it('syncs workspace data with optimistic concurrency', async () => {
    const register = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Data Tester', email: 'data@example.com', password: 'supersecret' },
    });
    const cookie = register.cookie;
    const initial = await request('/api/data', { cookie });
    expect(initial.data.version).toBe(0);

    const saved = await request('/api/data', {
      method: 'PUT',
      cookie,
      body: { version: 0, data: { items: [], activity: [] } },
    });
    expect(saved.response.status).toBe(200);
    expect(saved.data.version).toBe(1);

    const conflict = await request('/api/data', {
      method: 'PUT',
      cookie,
      body: { version: 0, data: { items: [], activity: [] } },
    });
    expect(conflict.response.status).toBe(409);
    expect(conflict.data.error.code).toBe('version_conflict');
    expect(conflict.data.version).toBe(1);
  });

  it('meters authenticated LLM usage and protects LLM endpoints from guests', async () => {
    const guest = await request('/api/llm/chat', {
      method: 'POST',
      body: {
        context: { topic: 'Rust', language: 'en' },
        messages: [{ role: 'user', content: 'What is ownership?' }],
      },
    });
    expect(guest.response.status).toBe(401);
    expect(guest.data.error.code).toBe('auth_required');

    const register = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'LLM Tester', email: 'llm@example.com', password: 'supersecret' },
    });
    const cookie = register.cookie;
    const chat = await request('/api/llm/chat', {
      method: 'POST',
      cookie,
      body: {
        context: {
          topic: 'Rust',
          itemTitle: 'Rust',
          level: 'Beginner',
          language: 'en',
          lessonTitle: 'Ownership',
          lessonSummary: 'Values have one owner.',
          keyPoints: ['One owner at a time'],
          content: 'Ownership is the core rule.',
          practice: 'Explain ownership.',
        },
        messages: [{ role: 'user', content: 'What is ownership?' }],
      },
    });
    expect(chat.response.status).toBe(200);
    expect(chat.data.reply).toContain('Ownership');

    const overview = await request('/api/account/overview', { cookie });
    expect(overview.data.plan.id).toBe('free');
    expect(overview.data.usage.tokensUsed).toBe(120);
    expect(overview.data.usage.coursesUsed).toBe(0);
  });

  it('activates a mock subscription and enforces course/token reservations', async () => {
    const register = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Plan Tester', email: 'plan@example.com', password: 'supersecret' },
    });
    const cookie = register.cookie;
    const checkout = await request('/api/billing/checkout', {
      method: 'POST',
      cookie,
      body: { planId: 'basic' },
    });
    expect(checkout.response.status).toBe(200);
    expect(checkout.data.mode).toBe('mock');
    expect(checkout.data.orderId).toBeTruthy();

    const completed = await request('/api/billing/mock/complete', {
      method: 'POST',
      cookie,
      body: { orderId: checkout.data.orderId },
    });
    expect(completed.response.status).toBe(200);
    expect(completed.data.plan.id).toBe('basic');
    expect(completed.data.subscription.planId).toBe('basic');

    const user = register.data.user;
    const freePlan = getPlan('free');
    expect(() =>
      reserveUsage(user.id, freePlan, { operation: 'outline', tokens: 1, courseCharge: 2 }),
    ).toThrow(QuotaError);
    try {
      reserveUsage(user.id, freePlan, { operation: 'outline', tokens: 1, courseCharge: 2 });
    } catch (error) {
      expect(error.code).toBe('course_limit_reached');
    }
    expect(getUsageSummary(user.id).courseLimit).toBe(10);
  });

  it('sends verification email, blocks login until verified, and allows resending', async () => {
    const sentEmails = [];
    const emailServer = createServer(async (req, res) => {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      sentEmails.push(JSON.parse(raw));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: `email-${sentEmails.length}` }));
    });
    const emailPort = await listen(emailServer);
    const previous = {
      REQUIRE_EMAIL_VERIFICATION: process.env.REQUIRE_EMAIL_VERIFICATION,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      MAIL_FROM: process.env.MAIL_FROM,
      RESEND_API_URL: process.env.RESEND_API_URL,
    };
    Object.assign(process.env, {
      REQUIRE_EMAIL_VERIFICATION: '1',
      RESEND_API_KEY: 'test-resend-key',
      MAIL_FROM: 'Skilltrail <no-reply@example.com>',
      RESEND_API_URL: `http://127.0.0.1:${emailPort}/emails`,
    });
    try {
      const register = await request('/api/auth/register', {
        method: 'POST',
        body: { name: 'Verify Tester', email: 'verify@example.com', password: 'supersecret' },
      });
      expect(register.response.status).toBe(201);
      expect(register.data.requiresVerification).toBe(true);
      expect(register.data.emailSent).toBe(true);
      expect(register.cookie).toBeNull();
      expect(sentEmails).toHaveLength(1);
      expect(sentEmails[0].to).toBe('verify@example.com');
      expect(sentEmails[0].from).toContain('no-reply@example.com');
      const link = sentEmails[0].text.match(/verify-email\?token=([^\s]+)/)?.[1];
      expect(link).toBeTruthy();

      const blocked = await request('/api/auth/login', {
        method: 'POST',
        body: { email: 'verify@example.com', password: 'supersecret' },
      });
      expect(blocked.response.status).toBe(403);
      expect(blocked.data.error.code).toBe('email_not_verified');

      const resent = await request('/api/auth/resend-verification', {
        method: 'POST',
        body: { email: 'verify@example.com' },
      });
      expect(resent.response.status).toBe(200);
      expect(resent.data.sent).toBe(true);
      expect(sentEmails).toHaveLength(2);

      const verified = await request('/api/auth/verify-email', {
        method: 'POST',
        body: { token: decodeURIComponent(link) },
      });
      expect(verified.response.status).toBe(200);

      const login = await request('/api/auth/login', {
        method: 'POST',
        body: { email: 'verify@example.com', password: 'supersecret' },
      });
      expect(login.response.status).toBe(200);
      expect(login.cookie).toContain('st_session=');
    } finally {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      await close(emailServer);
    }
  });

  it('keeps guest checkout blocked and lets the demo endpoint create a session', async () => {
    const guestCheckout = await request('/api/billing/checkout', {
      method: 'POST',
      body: { planId: 'basic' },
    });
    expect(guestCheckout.response.status).toBe(401);

    const demo = await request('/api/auth/demo', { method: 'POST' });
    expect(demo.response.status).toBe(201);
    expect(demo.data.user.name).toBe('Alex Morgan');
    expect(demo.cookie).toContain('st_session=');
  });
});
