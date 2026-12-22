import {
  LlmServiceError,
  generateChatReply,
  generateDetailWithLlm,
  generateExercisesWithLlm,
  generateOutlineWithLlm,
  generateWithLlm,
  getLlmStatus,
  reviewPracticeWithLlm,
} from './llm.mjs';
import {
  analyzeMaterialsWithLlm,
  generateContractsWithLlm,
  sanitizeMaterials,
} from './llm-contract.mjs';
import { getSessionUser } from './auth.mjs';
import { getEntitlement } from './billing.mjs';
import { QuotaError, reserveUsage, settleUsage } from './usage.mjs';
import {
  createUsageStore,
  runWithUsageStore,
} from './llm-usage-context.mjs';

const MAX_BODY_BYTES = 512 * 1024;
const LEARNING_TYPES = new Set(['course', 'roadmap', 'guide', 'quiz']);

const LLM_OPERATIONS = {
  '/api/llm/contract': { operation: 'contract', estimateTokens: 5_000, courseCharge: 0 },
  '/api/llm/material-analysis': {
    operation: 'material-analysis',
    estimateTokens: 20_000,
    courseCharge: 0,
  },
  '/api/llm/outline': { operation: 'outline', estimateTokens: 40_000, courseCharge: 1 },
  '/api/llm/detail': { operation: 'detail', estimateTokens: 30_000, courseCharge: 0 },
  '/api/llm/exercises': { operation: 'exercises', estimateTokens: 15_000, courseCharge: 0 },
  '/api/llm/chat': { operation: 'chat', estimateTokens: 10_000, courseCharge: 0 },
  '/api/llm/practice-review': {
    operation: 'practice-review',
    estimateTokens: 12_000,
    courseCharge: 0,
  },
  '/api/llm/generate': { operation: 'generate', estimateTokens: 80_000, courseCharge: 1 },
};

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

function hasMaterials(payload) {
  return Array.isArray(payload?.materials) && payload.materials.length > 0;
}

function validateOutlineBasics(payload) {
  const topic =
    typeof payload?.topic === 'string' ? payload.topic.trim().replace(/\s+/g, ' ') : '';
  const type = payload?.type;
  if (!topic || topic.length > 140) {
    throw new LlmServiceError(
      'topic must be a non-empty string with at most 140 characters.',
      { code: 'invalid_topic', status: 400 },
    );
  }
  if (!LEARNING_TYPES.has(type)) {
    throw new LlmServiceError('type must be one of: course, roadmap, guide, quiz.', {
      code: 'invalid_type',
      status: 400,
    });
  }
  return {
    topic,
    type,
    language:
      typeof payload?.language === 'string' && payload.language.trim()
        ? payload.language.trim()
        : 'auto',
    brief: payload?.brief,
  };
}

/**
 * Connect/Express-compatible middleware exposing the AI proxy.
 *
 * All cost-bearing endpoints require a signed-in account and enforce the
 * server-side plan quota. Tests may opt out with `{ requireAuth: false }`.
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

export function createLlmApiMiddleware(options = {}) {
  const requireAuth = options.requireAuth !== false;
  const meteringEnabled = options.metering !== false && requireAuth;
  const resolveUser = options.resolveUser ?? getSessionUser;
  const activeByUser = new Map();
  let globalActive = 0;

  async function executeRoute(pathname, payload) {
    if (pathname === '/api/llm/contract') {
      const { contracts, model } = await generateContractsWithLlm({
        topic: payload?.topic,
        language: typeof payload?.language === 'string' ? payload.language : 'auto',
        hints: payload?.hints,
      });
      return { contracts, engine: 'llm', model };
    }

    if (pathname === '/api/llm/material-analysis') {
      if (
        !Array.isArray(payload?.materials) ||
        sanitizeMaterials(payload.materials).length === 0
      ) {
        throw new LlmServiceError('Provide at least one readable material.', {
          code: 'invalid_materials',
          status: 400,
        });
      }
      const { analysis, model } = await analyzeMaterialsWithLlm({
        topic: payload?.topic,
        language: typeof payload?.language === 'string' ? payload.language : 'auto',
        contract: payload?.contract,
        materials: payload.materials,
      });
      return { analysis, engine: 'llm', model };
    }

    if (pathname === '/api/llm/detail') {
      const { detail, model } = await generateDetailWithLlm(payload);
      return { detail, engine: 'llm', model };
    }

    if (pathname === '/api/llm/exercises') {
      const { exercises, followUpQuestions, model } = await generateExercisesWithLlm(payload);
      return { exercises, followUpQuestions, engine: 'llm', model };
    }

    if (pathname === '/api/llm/chat') {
      const { reply, model } = await generateChatReply(payload);
      return { reply, engine: 'llm', model };
    }

    if (pathname === '/api/llm/practice-review') {
      const { review, model } = await reviewPracticeWithLlm(payload);
      return { review, engine: 'llm', model };
    }

    const basics = validateOutlineBasics(payload);
    if (pathname === '/api/llm/generate') {
      const { item, model } = await generateWithLlm(basics);
      return { item, engine: 'llm', model };
    }
    const { item, model } = await generateOutlineWithLlm({
      ...basics,
      contract: payload?.contract,
      goalHints: payload?.goalHints,
      materials: payload?.materials,
    });
    return { item, engine: 'llm', model };
  }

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

      const operation = LLM_OPERATIONS[pathname];
      if (!operation) {
        sendError(res, 404, 'not_found', 'Unknown API route.');
        return;
      }
      if (req.method !== 'POST') {
        sendError(res, 405, 'method_not_allowed', 'Use POST for this endpoint.', {
          Allow: 'POST',
        });
        return;
      }

      let user = null;
      if (requireAuth) {
        user = await resolveUser(req);
        if (!user) {
          sendError(res, 401, 'auth_required', 'Sign in to use AI generation.');
          return;
        }
      }

      const parsed = await readRequestJson(req, res);
      if (!parsed.ok) return;
      const payload = parsed.payload;

      const entitlement = user ? getEntitlement(user.id) : null;
      const plan = entitlement?.plan ?? null;
      if (plan && hasMaterials(payload) && !plan.limits.allowMaterials) {
        sendError(
          res,
          403,
          'plan_upgrade_required',
          'Reference materials are not included in your current plan. Upgrade to use them.',
        );
        return;
      }

      const globalLimit = Math.max(
        1,
        Number(process.env.LLM_MAX_CONCURRENT) || 12,
      );
      let reservation = null;
      let concurrencyCounted = false;
      if (meteringEnabled && user && plan) {
        const userActive = activeByUser.get(user.id) ?? 0;
        if (userActive >= plan.limits.maxConcurrent || globalActive >= globalLimit) {
          sendError(
            res,
            429,
            'concurrency_limited',
            'A previous AI request is still running. Wait for it to finish and try again.',
            { 'Retry-After': '5' },
          );
          return;
        }
        try {
          reservation = reserveUsage(user.id, plan, {
            operation: operation.operation,
            tokens: operation.estimateTokens,
            courseCharge: operation.courseCharge,
          });
        } catch (error) {
          if (error instanceof QuotaError) {
            sendError(res, error.status, error.code, error.message, { 'Retry-After': '60' });
            return;
          }
          throw error;
        }
        activeByUser.set(user.id, userActive + 1);
        globalActive += 1;
        concurrencyCounted = true;
      }

      const usageStore = createUsageStore();
      const startedAt = Date.now();
      let result;
      let failure = null;
      try {
        result = await runWithUsageStore(usageStore, () =>
          executeRoute(pathname, payload),
        );
      } catch (error) {
        failure = error;
      } finally {
        if (meteringEnabled && user) {
          try {
            settleUsage({
              reservation,
              status: failure ? 'error' : 'success',
              calls: usageStore.calls,
              errorCode:
                failure instanceof LlmServiceError
                  ? failure.code
                  : failure
                    ? 'internal_error'
                    : null,
              durationMs: Date.now() - startedAt,
              countCourse: !failure && operation.courseCharge > 0,
            });
          } catch (settleError) {
            console.error('[llm-api] failed to settle usage:', settleError);
          }
        }
        if (concurrencyCounted && user) {
          const remaining = (activeByUser.get(user.id) ?? 1) - 1;
          if (remaining <= 0) activeByUser.delete(user.id);
          else activeByUser.set(user.id, remaining);
          globalActive = Math.max(0, globalActive - 1);
        }
      }

      if (failure) throw failure;
      sendJson(res, 200, result);
    } catch (error) {
      if (error instanceof LlmServiceError) {
        if (error.status >= 500) {
          console.warn(`[llm-api] ${error.code}: ${error.message}`);
        }
        sendError(res, error.status, error.code, error.message);
        return;
      }
      if (error instanceof BodyError) {
        sendError(res, error.status, 'invalid_request', error.message);
        return;
      }
      console.error('[llm-api] unexpected error:', error);
      sendError(res, 500, 'internal_error', 'Unexpected server error.');
    }
  };
}
