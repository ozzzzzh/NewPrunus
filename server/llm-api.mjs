import {
  LlmServiceError,
  generateChatReply,
  generateDetailWithLlm,
  generateExercisesWithLlm,
  generateOutlineWithLlm,
  generateWithLlm,
  getLlmStatus,
} from './llm.mjs';
import {
  analyzeMaterialsWithLlm,
  generateContractsWithLlm,
  sanitizeMaterials,
} from './llm-contract.mjs';

const MAX_BODY_BYTES = 512 * 1024;
const LEARNING_TYPES = new Set(['course', 'roadmap', 'guide', 'quiz']);

class BodyError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'BodyError';
    this.status = status;
  }
}

function sendJson(res, status, payload) {
  if (res.writableEnded || res.headersSent) return;
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(payload));
}

function sendError(res, status, code, message, headers = {}) {
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
  sendJson(res, status, { error: { code, message } });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const declaredLength = Number(req.headers['content-length']);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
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
      if (size > MAX_BODY_BYTES) {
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
      if (size === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new BodyError('Request body must be valid JSON.', 400));
      }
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

function getPathname(req) {
  try {
    return new URL(req.url ?? '/', 'http://localhost').pathname;
  } catch {
    return '/';
  }
}

async function readRequestJson(req, res) {
  try {
    return { ok: true, payload: await readJsonBody(req) };
  } catch (error) {
    const status = error instanceof BodyError ? error.status : 400;
    const message =
      error instanceof BodyError ? error.message : 'Request body must be valid JSON.';
    sendError(res, status, 'invalid_request', message);
    return { ok: false, payload: null };
  }
}

/**
 * Connect/Express-compatible middleware exposing:
 *   GET  /api/llm/status   -> whether an external LLM is configured
 *   POST /api/llm/generate -> full LearningItem (kept for API consumers)
 *   POST /api/llm/outline  -> outline-only LearningItem (progressive flow)
 *   POST /api/llm/detail   -> one generated lesson / milestone / section / question
 *   POST /api/llm/exercises -> post-lesson question set + follow-up questions
 *   POST /api/llm/chat     -> AI tutor reply grounded in the current lesson
 *
 * The API key never leaves the server.
 */
export function llmApiPlugin() {
  return {
    name: 'skilltrail-llm-api',
    configureServer(server) {
      server.middlewares.use(createLlmApiMiddleware());
    },
    configurePreviewServer(server) {
      server.middlewares.use(createLlmApiMiddleware());
    },
  };
}

export function createLlmApiMiddleware() {
  return async function llmApiMiddleware(req, res, next) {
    const pathname = getPathname(req);
    if (!pathname.startsWith('/api/')) {
      if (typeof next === 'function') next();
      return;
    }

    try {
      if (pathname === '/api/llm/status') {
        if (req.method !== 'GET') {
          sendError(res, 405, 'method_not_allowed', 'Use GET for this endpoint.', {
            Allow: 'GET',
          });
          return;
        }
        sendJson(res, 200, getLlmStatus());
        return;
      }

      if (
        pathname === '/api/llm/generate' ||
        pathname === '/api/llm/outline' ||
        pathname === '/api/llm/contract' ||
        pathname === '/api/llm/material-analysis' ||
        pathname === '/api/llm/detail' ||
        pathname === '/api/llm/exercises' ||
        pathname === '/api/llm/chat'
      ) {
        if (req.method !== 'POST') {
          sendError(res, 405, 'method_not_allowed', 'Use POST for this endpoint.', {
            Allow: 'POST',
          });
          return;
        }

        const parsed = await readRequestJson(req, res);
        if (!parsed.ok) return;
        const payload = parsed.payload;

        if (pathname === '/api/llm/contract') {
          const { contracts, model } = await generateContractsWithLlm({
            topic: payload?.topic,
            language: typeof payload?.language === 'string' ? payload.language : 'auto',
            hints: payload?.hints,
          });
          sendJson(res, 200, { contracts, engine: 'llm', model });
          return;
        }

        if (pathname === '/api/llm/material-analysis') {
          if (!Array.isArray(payload?.materials) || sanitizeMaterials(payload.materials).length === 0) {
            sendError(res, 400, 'invalid_materials', 'Provide at least one readable material.');
            return;
          }
          const { analysis, model } = await analyzeMaterialsWithLlm({
            topic: payload?.topic,
            language: typeof payload?.language === 'string' ? payload.language : 'auto',
            contract: payload?.contract,
            materials: payload.materials,
          });
          sendJson(res, 200, { analysis, engine: 'llm', model });
          return;
        }

        if (pathname === '/api/llm/detail') {
          const { detail, model } = await generateDetailWithLlm(payload);
          sendJson(res, 200, { detail, engine: 'llm', model });
          return;
        }

        if (pathname === '/api/llm/exercises') {
          const { exercises, followUpQuestions, model } = await generateExercisesWithLlm(payload);
          sendJson(res, 200, { exercises, followUpQuestions, engine: 'llm', model });
          return;
        }

        if (pathname === '/api/llm/chat') {
          const { reply, model } = await generateChatReply(payload);
          sendJson(res, 200, { reply, engine: 'llm', model });
          return;
        }

        const topic =
          typeof payload?.topic === 'string' ? payload.topic.trim().replace(/\s+/g, ' ') : '';
        const type = payload?.type;
        const language =
          typeof payload?.language === 'string' && payload.language.trim()
            ? payload.language.trim()
            : 'auto';

        if (!topic || topic.length > 140) {
          sendError(
            res,
            400,
            'invalid_topic',
            'topic must be a non-empty string with at most 140 characters.',
          );
          return;
        }
        if (!LEARNING_TYPES.has(type)) {
          sendError(
            res,
            400,
            'invalid_type',
            'type must be one of: course, roadmap, guide, quiz.',
          );
          return;
        }

        const brief = payload?.brief;

        if (pathname === '/api/llm/generate') {
          const { item, model } = await generateWithLlm({ topic, type, language, brief });
          sendJson(res, 200, { item, engine: 'llm', model });
          return;
        }

        const { item, model } = await generateOutlineWithLlm({
          topic,
          type,
          language,
          brief,
          contract: payload?.contract,
          goalHints: payload?.goalHints,
          materials: payload?.materials,
        });
        sendJson(res, 200, { item, engine: 'llm', model });
        return;
      }

      sendError(res, 404, 'not_found', 'Unknown API route.');
    } catch (error) {
      if (error instanceof LlmServiceError) {
        if (error.status >= 500) {
          console.warn(`[llm-api] ${error.code}: ${error.message}`);
        }
        sendError(res, error.status, error.code, error.message);
        return;
      }
      console.error('[llm-api] unexpected error:', error);
      sendError(res, 500, 'internal_error', 'Unexpected server error.');
    }
  };
}
