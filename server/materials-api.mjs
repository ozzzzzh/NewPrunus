import dns from 'node:dns/promises';
import net from 'node:net';
import { getSessionUser } from './auth.mjs';
import { rateLimit } from './rate-limit.mjs';

const MAX_BODY_BYTES = 16 * 1024;
const MAX_REDIRECTS = 3;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 8000;

class MaterialError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = 'MaterialError';
    this.code = code;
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

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function sendError(res, status, code, message) {
  sendJson(res, status, { error: { code, message } });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new MaterialError('payload_too_large', 'Request body is too large.', 413));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new MaterialError('invalid_request', 'Request body must be valid JSON.', 400));
      }
    });
    req.on('error', () => reject(new MaterialError('invalid_request', 'Could not read request body.', 400)));
  });
}

function isPrivateIpv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateAddress(address) {
  if (net.isIPv4(address)) return isPrivateIpv4(address);
  if (!net.isIPv6(address)) return true;
  const normalized = address.toLowerCase();
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('::ffff:')) return isPrivateIpv4(normalized.slice(7));
  if (normalized.startsWith('fc') || normalized.startsWith('fd') || normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) return true;
  return false;
}

async function assertSafeUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new MaterialError('invalid_url', 'That URL is not valid.', 400);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new MaterialError('invalid_url', 'Only http and https URLs are supported.', 400);
  }
  if (parsed.username || parsed.password) {
    throw new MaterialError('invalid_url', 'URLs with credentials are not supported.', 400);
  }
  const host = parsed.hostname;
  if (!host) throw new MaterialError('invalid_url', 'That URL is not valid.', 400);
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new MaterialError('blocked_url', 'That address is not allowed.', 400);
  }
  if (net.isIP(host)) {
    if (isPrivateAddress(host)) throw new MaterialError('blocked_url', 'That address is not allowed.', 400);
    return parsed;
  }
  let addresses;
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    throw new MaterialError('fetch_failed', 'Could not resolve that host.', 502);
  }
  if (!addresses.length || addresses.some((entry) => isPrivateAddress(entry.address))) {
    throw new MaterialError('blocked_url', 'That address is not allowed.', 400);
  }
  return parsed;
}

async function fetchText(rawUrl, redirects = 0) {
  const url = await assertSafeUrl(rawUrl);
  let response;
  try {
    response = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'user-agent': 'SkilltrailMaterialFetcher/1.0',
        accept: 'text/html, text/plain, text/markdown;q=0.9, */*;q=0.5',
      },
    });
  } catch (error) {
    if (error instanceof MaterialError) throw error;
    throw new MaterialError('fetch_failed', 'Could not reach that page.', 502);
  }
  if (response.status >= 300 && response.status < 400) {
    if (redirects >= MAX_REDIRECTS) {
      throw new MaterialError('fetch_failed', 'Too many redirects while fetching that page.', 502);
    }
    const location = response.headers.get('location');
    if (!location) throw new MaterialError('fetch_failed', 'That page did not return readable content.', 502);
    const next = new URL(location, url).toString();
    return fetchText(next, redirects + 1);
  }
  if (!response.ok) {
    throw new MaterialError('fetch_failed', `That page returned HTTP ${response.status}.`, 502);
  }
  const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
  const allowed = contentType.includes('text/html') || contentType.includes('text/plain') || contentType.includes('text/markdown') || contentType === '';
  if (!allowed) {
    throw new MaterialError('unsupported_content', 'That page is not HTML or plain text.', 415);
  }
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > MAX_RESPONSE_BYTES) {
    throw new MaterialError('payload_too_large', 'That page is too large to read.', 413);
  }
  return { html: new TextDecoder().decode(buffer), contentType, url: url.toString() };
}

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)));
}

function htmlToText(html) {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6]|\/tr)[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();
}

async function handleUrlExtract(req, res) {
  let parsed;
  try {
    parsed = await readJsonBody(req);
  } catch (error) {
    sendError(res, error.status ?? 400, error.code ?? 'invalid_request', error.message);
    return;
  }
  const rawUrl = typeof parsed.url === 'string' ? parsed.url.trim() : '';
  if (!rawUrl || rawUrl.length > 2000) {
    sendError(res, 400, 'invalid_url', 'Provide a valid http(s) URL.');
    return;
  }
  try {
    const { html, contentType, url } = await fetchText(rawUrl);
    const isHtml = contentType.includes('html') || /<html[\s>]/i.test(html);
    let title = '';
    if (isHtml) {
      const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (match) title = decodeEntities(match[1].replace(/\s+/g, ' ').trim()).slice(0, 200);
    }
    const text = isHtml ? htmlToText(html) : html.trim();
    if (!text) {
      sendError(res, 422, 'empty_content', 'That page did not contain readable text.');
      return;
    }
    sendJson(res, 200, { title: title || new URL(url).hostname, url, text: text.slice(0, 120_000) });
  } catch (error) {
    if (error instanceof MaterialError) {
      sendError(res, error.status, error.code, error.message);
      return;
    }
    console.error('[materials-api] unexpected error:', error);
    sendError(res, 500, 'internal_error', 'Could not read that page.');
  }
}

export function createMaterialsApiMiddleware() {
  return async function materialsApiMiddleware(req, res, next) {
    const pathname = getPathname(req);
    if (pathname !== '/api/materials/url') {
      if (typeof next === 'function') next();
      return;
    }
    if (req.method !== 'POST') {
      sendError(res, 405, 'method_not_allowed', 'Use POST for this endpoint.');
      return;
    }
    const user = getSessionUser(req);
    if (!user) {
      sendError(res, 401, 'auth_required', 'Sign in to fetch reference materials.');
      return;
    }
    const limit = rateLimit(`materials:${user.id}`, { limit: 40, windowMs: 60 * 60 * 1000 });
    if (!limit.allowed) {
      sendError(res, 429, 'rate_limited', 'Too many material requests. Try again later.');
      return;
    }
    await handleUrlExtract(req, res);
  };
}

export function materialsApiPlugin() {
  return {
    name: 'skilltrail-materials-api',
    configureServer(server) {
      server.middlewares.use(createMaterialsApiMiddleware());
    },
    configurePreviewServer(server) {
      server.middlewares.use(createMaterialsApiMiddleware());
    },
  };
}
