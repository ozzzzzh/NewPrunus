import { LEARNING_TYPES, LlmOutputError, LlmServiceError, getLlmConfig } from './llm-config.mjs';
import { cleanString, extractJsonObject } from './llm-normalize.mjs';
import { estimateTokensFromText, recordProviderUsage } from './llm-usage-context.mjs';

function extractMessageContent(data) {
  const choice = data && Array.isArray(data.choices) ? data.choices[0] : null;
  const message = choice && typeof choice === 'object' ? choice.message : null;
  const content = message && typeof message === 'object' ? message.content : null;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && typeof part.text === 'string') return part.text;
        return '';
      })
      .join('');
  }
  return '';
}

function chatCompletionsUrl(baseUrl) {
  return /\/chat\/completions$/.test(baseUrl) ? baseUrl : `${baseUrl}/chat/completions`;
}

function finiteTokenCount(value) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function recordUsageFromProvider(data, config, messages, content) {
  const raw = data && typeof data === 'object' && data.usage && typeof data.usage === 'object'
    ? data.usage
    : null;
  const inputTokens =
    finiteTokenCount(raw?.prompt_tokens) ?? finiteTokenCount(raw?.input_tokens);
  const outputTokens =
    finiteTokenCount(raw?.completion_tokens) ?? finiteTokenCount(raw?.output_tokens);
  const cacheHitTokens =
    finiteTokenCount(raw?.prompt_cache_hit_tokens) ??
    finiteTokenCount(raw?.prompt_tokens_details?.cached_tokens) ??
    finiteTokenCount(raw?.input_tokens_details?.cached_tokens) ??
    0;
  const estimated = inputTokens === null && outputTokens === null;
  recordProviderUsage({
    inputTokens: inputTokens ?? estimateTokensFromText(messages),
    outputTokens: outputTokens ?? estimateTokensFromText(content),
    cacheHitTokens,
    estimated,
    model: typeof data?.model === 'string' && data.model ? data.model : config.model,
  });
}

async function requestChatCompletion(messages, config, options = { jsonMode: true, minimal: false }) {
  const body = { model: config.model, messages };
  if (!options.minimal) {
    body.temperature = config.temperature;
    body.max_tokens = config.maxTokens;
    if (options.jsonMode && config.jsonMode) {
      body.response_format = { type: 'json_object' };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);

  let response;
  let responseText;
  try {
    response = await fetch(chatCompletionsUrl(config.baseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
        ...config.extraHeaders,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    responseText = await response.text();
  } catch {
    if (controller.signal.aborted) {
      throw new LlmServiceError('The LLM request timed out.', {
        code: 'llm_timeout',
        status: 504,
      });
    }
    throw new LlmServiceError('Could not reach the LLM provider.', {
      code: 'llm_unreachable',
      status: 502,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    // Compatibility ladder for OpenAI-compatible providers:
    // 1) JSON mode as sent, 2) plain JSON without response_format,
    // 3) only model + messages for providers that reject extra parameters.
    if (response.status === 400 && !options.minimal) {
      if (options.jsonMode && config.jsonMode) {
        return requestChatCompletion(messages, config, { jsonMode: false, minimal: false });
      }
      return requestChatCompletion(messages, config, { jsonMode: false, minimal: true });
    }
    if (response.status === 401 || response.status === 403) {
      throw new LlmServiceError('The LLM provider rejected the API key.', {
        code: 'llm_auth',
        status: 502,
      });
    }
    if (response.status === 429) {
      throw new LlmServiceError('The LLM provider rate-limited the request.', {
        code: 'llm_rate_limited',
        status: 429,
      });
    }
    if (response.status >= 500) {
      throw new LlmServiceError(`The LLM provider is temporarily unavailable (HTTP ${response.status}).`, {
        code: 'llm_unavailable',
        status: 502,
      });
    }
    throw new LlmServiceError(`The LLM provider rejected the request (HTTP ${response.status}).`, {
      code: 'llm_rejected',
      status: 502,
    });
  }

  let data;
  try {
    data = JSON.parse(responseText);
  } catch {
    throw new LlmServiceError('The LLM provider returned a non-JSON response.', {
      code: 'llm_bad_response',
      status: 502,
    });
  }

  if (data?.choices?.[0]?.finish_reason === 'length') {
    // Usage is still recorded: the provider charged for the truncated reply.
    const contentForUsage = extractMessageContent(data);
    recordUsageFromProvider(data, config, messages, contentForUsage);
    throw new LlmServiceError('The LLM response was cut off before it finished.', {
      code: 'llm_truncated',
      status: 502,
    });
  }

  const content = extractMessageContent(data);
  recordUsageFromProvider(data, config, messages, content);
  if (!content.trim()) {
    throw new LlmServiceError('The LLM provider returned an empty response.', {
      code: 'llm_empty',
      status: 502,
    });
  }
  return content;
}

/**
 * Reasoning-capable providers may spend the whole max_tokens budget on hidden
 * reasoning and return an empty/truncated final message. Retry once with a
 * larger budget instead of failing the whole request.
 */
export async function requestChatCompletionWithGrowth(messages, config, options) {
  try {
    return await requestChatCompletion(messages, config, options);
  } catch (error) {
    if (
      error instanceof LlmServiceError &&
      (error.code === 'llm_truncated' || error.code === 'llm_empty') &&
      config.maxTokens < 16000
    ) {
      const grownConfig = {
        ...config,
        maxTokens: Math.min(16000, Math.max(config.maxTokens * 2, 8192)),
        timeoutMs: Math.min(config.timeoutMs, 90_000),
      };
      return requestChatCompletion(messages, grownConfig, options);
    }
    throw error;
  }
}

export function requireConfiguredConfig() {
  const config = getLlmConfig();
  if (!config.configured) {
    throw new LlmServiceError(
      'External LLM is not configured. Set LLM_API_KEY (and optionally LLM_BASE_URL / LLM_MODEL).',
      { code: 'llm_not_configured', status: 503 },
    );
  }
  return config;
}

export function validateTopicAndType(topic, type) {
  if (!LEARNING_TYPES.includes(type)) {
    throw new LlmServiceError('Unsupported learning type.', { code: 'invalid_type', status: 400 });
  }
  const cleanTopic = cleanString(topic, 140);
  if (!cleanTopic) {
    throw new LlmServiceError('The learning goal must not be empty.', {
      code: 'invalid_topic',
      status: 400,
    });
  }
  return cleanTopic;
}

export function normalizeBrief(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const brief = {};
  for (const [key, max] of [
    ['audience', 160],
    ['goal', 240],
    ['duration', 100],
  ]) {
    const text = cleanString(value[key], max);
    if (text) brief[key] = text;
  }
  return Object.keys(brief).length > 0 ? brief : undefined;
}

export function formatBriefContext(brief) {
  if (!brief) return '';
  const lines = ['Learner brief confirmed before generation:'];
  if (brief.audience) lines.push(`- Audience: ${brief.audience}`);
  if (brief.goal) lines.push(`- Target outcome: ${brief.goal}`);
  if (brief.duration) lines.push(`- Time budget: ${brief.duration}`);
  return lines.length > 1 ? lines.join('\n') : '';
}

/**
 * Run one model request and normalize the result. If the model returns invalid
 * JSON or JSON that fails structural validation, ask it once to correct itself.
 */
export async function generateJsonWithRepair({ config, messages, normalize, invalidLabel, budgetMs = 0 }) {
  const conversation = [...messages];
  let lastErrorMessage = '';
  const deadline = budgetMs > 0 ? Date.now() + budgetMs : Infinity;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 1000) {
      throw new LlmServiceError('The LLM request timed out.', {
        code: 'llm_timeout',
        status: 504,
      });
    }
    const attemptConfig = Number.isFinite(deadline)
      ? { ...config, timeoutMs: Math.min(config.timeoutMs, remaining) }
      : config;
    const content = await requestChatCompletionWithGrowth(conversation, attemptConfig);

    try {
      const payload = extractJsonObject(content);
      return normalize(payload);
    } catch (error) {
      if (!(error instanceof LlmOutputError)) throw error;
      lastErrorMessage = error.message;
      // Keep a short diagnostic trail so an occasional provider formatting
      // failure can be investigated from the service logs without the raw
      // prompt or API key.
      const preview =
        content.length > 360
          ? `${content.slice(0, 220)} … ${content.slice(-120)}`
          : content;
      console.warn(
        `[llm] unusable ${invalidLabel} (attempt ${attempt + 1}): ${error.message} | content=${JSON.stringify(preview)}`,
      );
      if (attempt === 0) {
        conversation.push(
          { role: 'assistant', content: content.slice(0, 8000) },
          {
            role: 'user',
            content: `Your previous reply was invalid: ${lastErrorMessage} Return only one complete corrected JSON object that follows the schema exactly. Do not use markdown fences or add commentary.`,
          },
        );
      }
    }
  }

  throw new LlmServiceError(
    `The LLM returned ${invalidLabel} that did not match the required format. ${lastErrorMessage}`.trim(),
    { code: 'llm_invalid_output', status: 502 },
  );
}
