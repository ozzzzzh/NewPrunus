import type { AuthUser, UiLanguage } from '../types';
import {
  findUserByEmail,
  hasUserData,
  loadUsers,
  saveUsers,
  saveUserData,
  type StoredUser,
} from './storage';
import {
  buildDemoData,
  DEMO_EMAIL,
  DEMO_NAME,
  DEMO_PASSWORD,
} from './seed';
import { uid } from './utils';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PBKDF2_ITERATIONS = 100_000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function randomHex(byteLength: number): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    return bytesToHex(crypto.getRandomValues(new Uint8Array(byteLength)));
  }
  let value = '';
  for (let i = 0; i < byteLength * 2; i += 1) value += Math.floor(Math.random() * 16).toString(16);
  return value;
}

function fallbackHash(value: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = Math.imul(h2 + code, 0x85ebca6b) >>> 0;
  }
  return `fallback$${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(password),
        'PBKDF2',
        false,
        ['deriveBits'],
      );
      const bits = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: encoder.encode(salt),
          iterations: PBKDF2_ITERATIONS,
          hash: 'SHA-256',
        },
        keyMaterial,
        256,
      );
      return `pbkdf2$${bytesToHex(new Uint8Array(bits))}`;
    } catch {
      // Fall through to the deterministic fallback in unusual browser contexts.
    }
  }
  return fallbackHash(`${salt}:${password}`);
}

export function toAuthUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

export async function registerUser(
  name: string,
  email: string,
  password: string,
): Promise<StoredUser> {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (cleanName.length < 2) throw new Error('Enter your name (at least 2 characters).');
  if (!EMAIL_PATTERN.test(cleanEmail)) throw new Error('Enter a valid email address.');
  if (password.length < 8) throw new Error('Password must be at least 8 characters.');

  const users = loadUsers();
  if (users.some((user) => user.email === cleanEmail)) {
    throw new Error('An account with this email already exists. Try signing in instead.');
  }

  const salt = randomHex(16);
  const passwordHash = await hashPassword(password, salt);
  const user: StoredUser = {
    id: uid('user'),
    name: cleanName,
    email: cleanEmail,
    createdAt: new Date().toISOString(),
    salt,
    passwordHash,
  };

  users.push(user);
  saveUsers(users);
  return user;
}

export async function authenticate(email: string, password: string): Promise<StoredUser | null> {
  const user = findUserByEmail(email);
  if (!user) return null;
  const hash = await hashPassword(password, user.salt);
  return hash === user.passwordHash ? user : null;
}

let demoPromise: Promise<StoredUser> | null = null;

/** Create the local demo account and its starting workspace exactly once. */
export function ensureDemoAccount(language: UiLanguage = 'en'): Promise<StoredUser> {
  if (!demoPromise) {
    demoPromise = (async () => {
      let user = findUserByEmail(DEMO_EMAIL);
      if (!user) {
        const salt = randomHex(16);
        const passwordHash = await hashPassword(DEMO_PASSWORD, salt);
        const users = loadUsers();
        user = {
          id: uid('user'),
          name: DEMO_NAME,
          email: DEMO_EMAIL,
          createdAt: new Date().toISOString(),
          salt,
          passwordHash,
        };
        users.push(user);
        saveUsers(users);
      }
      if (!hasUserData(user.id)) {
        saveUserData(user.id, buildDemoData(language));
      }
      return user;
    })().catch((error) => {
      demoPromise = null;
      throw error;
    });
  }
  return demoPromise;
}
