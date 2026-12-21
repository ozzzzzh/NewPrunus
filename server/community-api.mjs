import {
  CommunityError,
  addPathFeedback,
  deleteSharedPath,
  getSharedPath,
  incrementPathReuse,
  listSharedPaths,
  publishPath,
  reportSharedPath,
  updateSharedPath,
} from './community-store.mjs';

const MAX_BODY_BYTES = 600 * 1024;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMITS = {
  publish: 20,
  feedback: 60,
  report: 30,
  write: 60,
};
const rateBuckets = new Map();

class BodyError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'BodyError';
    this.status = status;
    this.code = code;
  }
}

function getPathname(req) {
  try {
    return new URL(req.url ?? '/', 'http://localhost').pathname;
  } catch {
    return '/';
  }
}

function getQuery(req) {
  try {
    return new URL(req.url ?? '/', 'http://localhost').searchParams;
  } catch {
    return new URLSearchParams();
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
        reject(new BodyError(413, 'payload_too_large', 'Request body is too large.'));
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
        reject(new BodyError(400, 'invalid_request', 'Request body must be valid JSON.'));
      }
    });
    req.on('error', () => reject(new BodyError(400, 'invalid_request', 'Could not read request body.')));
  });
}

function clientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.split(',')[0].trim();
  return req.socket?.remoteAddress ?? 'unknown';
}

function checkRateLimit(req, bucketName) {
  const now = Date.now();
  const key = `${bucketName}:${clientIp(req)}`;
  const current = rateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (current.count >= (RATE_LIMITS[bucketName] ?? 30)) return false;
  current.count += 1;
  return true;
}

async function handleCommunity(req, res, pathname) {
  const method = req.method ?? 'GET';

  if (pathname === '/api/community/paths') {
    if (method === 'GET') {
      const q = getQuery(req).get('q') ?? '';
      sendJson(res, 200, { paths: listSharedPaths(q) });
      return;
    }
    if (method === 'POST') {
      if (!checkRateLimit(req, 'publish')) {
        sendError(res, 429, 'rate_limited', 'Too many publishes from this address. Try again later.');
        return;
      }
      const body = await readJsonBody(req);
      const authorName = typeof body.authorName === 'string' ? body.authorName : '';
      const result = publishPath({ path: body.path ?? body, authorName });
      sendJson(res, 201, result);
      return;
    }
    sendError(res, 405, 'method_not_allowed', 'Use GET or POST for this endpoint.');
    return;
  }

  const match = pathname.match(/^\/api\/community\/paths\/([^/]+)(?:\/(reuse|feedback|report))?$/);
  if (!match) {
    sendError(res, 404, 'not_found', 'Unknown API route.');
    return;
  }
  const id = decodeURIComponent(match[1]);
  const action = match[2] ?? '';

  if (action === 'reuse') {
    if (method !== 'POST') {
      sendError(res, 405, 'method_not_allowed', 'Use POST for this endpoint.');
      return;
    }
    sendJson(res, 200, incrementPathReuse(id));
    return;
  }

  if (action === 'feedback') {
    if (method !== 'POST') {
      sendError(res, 405, 'method_not_allowed', 'Use POST for this endpoint.');
      return;
    }
    if (!checkRateLimit(req, 'feedback')) {
      sendError(res, 429, 'rate_limited', 'Too many feedback submissions. Try again later.');
      return;
    }
    const body = await readJsonBody(req);
    const summary = addPathFeedback(id, body);
    sendJson(res, 201, { feedback: summary });
    return;
  }

  if (action === 'report') {
    if (method !== 'POST') {
      sendError(res, 405, 'method_not_allowed', 'Use POST for this endpoint.');
      return;
    }
    if (!checkRateLimit(req, 'report')) {
      sendError(res, 429, 'rate_limited', 'Too many reports. Try again later.');
      return;
    }
    const body = await readJsonBody(req);
    sendJson(res, 200, reportSharedPath(id, body?.reason));
    return;
  }

  if (method === 'GET') {
    sendJson(res, 200, getSharedPath(id));
    return;
  }
  if (method === 'PUT' || method === 'DELETE') {
    if (!checkRateLimit(req, 'write')) {
      sendError(res, 429, 'rate_limited', 'Too many changes. Try again later.');
      return;
    }
    const token = req.headers?.['x-owner-token'];
    if (typeof token !== 'string' || !token) {
      sendError(res, 403, 'forbidden', 'An owner token is required for this action.');
      return;
    }
    if (method === 'DELETE') {
      sendJson(res, 200, deleteSharedPath(id, token));
      return;
    }
    const body = await readJsonBody(req);
    const authorName = typeof body.authorName === 'string' ? body.authorName : '';
    sendJson(res, 200, updateSharedPath(id, token, { path: body.path ?? body, authorName }));
    return;
  }
  sendError(res, 405, 'method_not_allowed', 'Use GET, PUT or DELETE for this endpoint.');
}

export function createCommunityApiMiddleware() {
  return async function communityApiMiddleware(req, res, next) {
    const pathname = getPathname(req);
    if (!pathname.startsWith('/api/community/')) {
      if (typeof next === 'function') next();
      return;
    }
    try {
      await handleCommunity(req, res, pathname);
    } catch (error) {
      if (error instanceof CommunityError) {
        sendError(res, error.status, error.code, error.message);
        return;
      }
      if (error instanceof BodyError) {
        sendError(res, error.status, error.code, error.message);
        return;
      }
      console.error('[community-api] unexpected error:', error);
      sendError(res, 500, 'internal_error', 'Unexpected server error.');
    }
  };
}

export function communityApiPlugin() {
  return {
    name: 'skilltrail-community-api',
    configureServer(server) {
      server.middlewares.use(createCommunityApiMiddleware());
    },
    configurePreviewServer(server) {
      server.middlewares.use(createCommunityApiMiddleware());
    },
  };
}
