import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
import { getDb, newId } from './db.mjs';

const scrypt = promisify(scryptCallback);
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;

export const SESSION_COOKIE_DEFAULT = 'st_session';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class AuthError extends Error {
  constructor(message, { code = 'auth_error', status = 400 } = {}) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
    this.status = status;
  }
}

export function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function validateEmail(value) {
  const email = normalizeEmail(value);
  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new AuthError('Enter a valid email address.', { code: 'invalid_email', status: 400 });
  }
  return email;
}

export function validateName(value) {
  const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (name.length < 2 || name.length > 80) {
    throw new AuthError('Enter your name (at least 2 characters).', {
      code: 'invalid_name',
      status: 400,
    });
  }
  return name;
}

export function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 8) {
    throw new AuthError('Password must be at least 8 characters.', {
      code: 'weak_password',
      status: 400,
    });
  }
  if (value.length > 200) {
    throw new AuthError('Password is too long.', { code: 'invalid_password', status: 400 });
  }
  return value;
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: SCRYPT_MAXMEM,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

export async function verifyPassword(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, nRaw, rRaw, pRaw, saltRaw, hashRaw] = parts;
  const N = Number(nRaw);
  const r = Number(rRaw);
  const p = Number(pRaw);
  if (![N, r, p].every((value) => Number.isFinite(value) && value > 0)) return false;
  let expected;
  try {
    expected = Buffer.from(hashRaw, 'base64url');
  } catch {
    return false;
  }
  let derived;
  try {
    derived = await scrypt(password, Buffer.from(saltRaw, 'base64url'), expected.length, {
      N,
      r,
      p,
      maxmem: SCRYPT_MAXMEM,
    });
  } catch {
    return false;
  }
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

export function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    avatar: row.avatar ?? null,
    emailVerified: Boolean(row.email_verified),
    role: row.role ?? 'user',
    createdAt: row.created_at,
  };
}

export function findUserByEmail(email) {
  return getDb().prepare('SELECT * FROM users WHERE email = ?').get(normalizeEmail(email)) ?? null;
}

export function findUserById(id) {
  return getDb().prepare('SELECT * FROM users WHERE id = ?').get(id) ?? null;
}

export async function createUser({
  name,
  email,
  password,
  emailVerified = false,
  role = 'user',
}) {
  const cleanName = validateName(name);
  const cleanEmail = validateEmail(email);
  const cleanPassword = validatePassword(password);
  if (findUserByEmail(cleanEmail)) {
    throw new AuthError('An account with this email already exists. Try signing in instead.', {
      code: 'email_taken',
      status: 409,
    });
  }
  const passwordHash = await hashPassword(cleanPassword);
  const id = newId('user');
  const now = new Date().toISOString();
  try {
    getDb()
      .prepare(
        `INSERT INTO users (id, email, name, password_hash, email_verified, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, cleanEmail, cleanName, passwordHash, emailVerified ? 1 : 0, role, now, now);
  } catch (error) {
    if (String(error?.message ?? '').includes('UNIQUE')) {
      throw new AuthError('An account with this email already exists. Try signing in instead.', {
        code: 'email_taken',
        status: 409,
      });
    }
    throw error;
  }
  return findUserById(id);
}

export async function authenticateUser(email, password) {
  const user = findUserByEmail(email);
  if (!user) {
    // Spend comparable time so unknown emails are harder to enumerate.
    await hashPassword(typeof password === 'string' ? password : 'invalid-password');
    return null;
  }
  const valid = await verifyPassword(password, user.password_hash);
  return valid ? user : null;
}

/* -------------------------------- Sessions -------------------------------- */

export function sessionCookieName() {
  return (process.env.SESSION_COOKIE_NAME ?? '').trim() || SESSION_COOKIE_DEFAULT;
}

function sessionMaxAgeSeconds() {
  const days = Number(process.env.SESSION_DAYS);
  const safeDays = Number.isFinite(days) && days > 0 ? Math.min(365, Math.max(1, days)) : 30;
  return safeDays * 24 * 60 * 60;
}

export function parseCookies(header) {
  const out = {};
  if (typeof header !== 'string' || !header) return out;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

export function hashSessionToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

function shouldUseSecureCookie(req) {
  const configured = (process.env.SESSION_COOKIE_SECURE ?? 'auto').trim().toLowerCase();
  if (configured === 'true') return true;
  if (configured === 'false') return false;
  if (req?.socket?.encrypted) return true;
  const forwarded = req?.headers?.['x-forwarded-proto'];
  if (typeof forwarded === 'string' && forwarded.split(',')[0].trim().toLowerCase() === 'https') {
    return true;
  }
  return (process.env.APP_ORIGIN ?? '').trim().startsWith('https://');
}

function cookieString(req, value, maxAgeSeconds) {
  const parts = [
    `${sessionCookieName()}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (shouldUseSecureCookie(req)) parts.push('Secure');
  return parts.join('; ');
}

export function createSession(userId, req, res) {
  const db = getDb();
  const token = randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const expires = new Date(now.getTime() + sessionMaxAgeSeconds() * 1000);
  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(tokenHash, userId, now.toISOString(), expires.toISOString(), now.toISOString());
  // Drop expired sessions opportunistically.
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now.toISOString());
  res.setHeader('Set-Cookie', cookieString(req, token, sessionMaxAgeSeconds()));
  return token;
}

export function getSessionToken(req) {
  const cookies = parseCookies(req?.headers?.cookie);
  return cookies[sessionCookieName()] || null;
}

export function getSessionUser(req) {
  const token = getSessionToken(req);
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(hashSessionToken(token), new Date().toISOString());
  return row ?? null;
}

export function clearSession(req, res) {
  const token = getSessionToken(req);
  if (token) {
    try {
      getDb().prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashSessionToken(token));
    } catch {
      // Logout still clears the browser cookie below.
    }
  }
  res.setHeader('Set-Cookie', cookieString(req, '', 0));
}

export function invalidateUserSessions(userId) {
  getDb().prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

/* ------------------------------ Email tokens ------------------------------ */

export function hashEmailToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

export function createEmailToken({ userId, email, kind, ttlMs = 24 * 60 * 60 * 1000 }) {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  const expires = new Date(now.getTime() + ttlMs);
  getDb()
    .prepare(
      `INSERT INTO email_tokens (token_hash, user_id, email, kind, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      hashEmailToken(token),
      userId ?? null,
      normalizeEmail(email),
      kind,
      expires.toISOString(),
      now.toISOString(),
    );
  return token;
}

export function consumeEmailToken(token, kind) {
  if (typeof token !== 'string' || !token) return null;
  const hash = hashEmailToken(token);
  const db = getDb();
  const row = db
    .prepare(
      `SELECT * FROM email_tokens
       WHERE token_hash = ? AND kind = ? AND used_at IS NULL AND expires_at > ?`,
    )
    .get(hash, kind, new Date().toISOString());
  if (!row) return null;
  db.prepare('UPDATE email_tokens SET used_at = ? WHERE token_hash = ?').run(
    new Date().toISOString(),
    hash,
  );
  return row;
}

export function deleteAccount(userId) {
  const db = getDb();
  const tables = [
    'sessions',
    'email_tokens',
    'user_data',
    'subscriptions',
    'orders',
    'usage_periods',
    'usage_reservations',
    'llm_usage',
  ];
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const table of tables) {
      db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).run(userId);
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    db.exec('COMMIT');
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors.
    }
    throw error;
  }
}
