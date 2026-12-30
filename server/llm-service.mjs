import { LlmOutputError, LlmServiceError } from './llm-config.mjs';
import { buildMessages, buildOutlineMessages, validateDetailRequest, buildDetailMessages, validateExerciseRequest, buildExerciseMessages, validateChatRequest, buildChatMessages, validatePracticeReviewRequest, buildPracticeReviewMessages } from './llm-prompts.mjs';
import { resolveLanguage } from './llm-language.mjs';
import { cleanString, normalizeLlmItem, normalizeOutlineItem, normalizeDetailChunk, normalizeExerciseSet } from './llm-normalize.mjs';
import { requestChatCompletionWithGrowth, requireConfiguredConfig, validateTopicAndType, normalizeBrief, generateJsonWithRepair } from './llm-client.mjs';
import { classifyLearningScope, collectResearch } from './research.mjs';
import {
  sanitizeContractContext,
  sanitizeGoalHints,
  sanitizeMaterials,
} from './llm-contract.mjs';


/**
 * Generate a complete LearningItem in one request (kept for API consumers).
 */
export async function generateWithLlm({ topic, type, language = 'auto', brief }) {
  const config = requireConfiguredConfig();
  const cleanTopic = validateTopicAndType(topic, type);
  const cleanBrief = normalizeBrief(brief);
  const scope = classifyLearningScope(cleanTopic);
  const research = config.researchEnabled
    ? await collectResearch(cleanTopic, scope, {
        language: resolveLanguage(language, cleanTopic),
        timeoutMs: config.researchTimeoutMs,
        maxSources: config.researchMaxSources,
      })
    : { scope, label: scope.label, sources: [] };
  const messages = buildMessages(cleanTopic, type, language, research, cleanBrief);
  const item = await generateJsonWithRepair({
    config,
    messages,
    normalize: (payload) => {
      const normalized = normalizeLlmItem(type, payload, cleanTopic, language);
      return cleanBrief ? { ...normalized, brief: cleanBrief } : normalized;
    },
    invalidLabel: 'a learning path',
    budgetMs: 170_000,
  });
  return { item, model: config.model, research: { scope: scope.kind, sources: research.sources } };
}

/**
 * Generate only the structural outline (titles, summaries, durations, quiz
 * metadata). Bodies are generated later, one piece at a time, by
 * generateDetailWithLlm.
 */
export async function generateOutlineWithLlm({
  topic,
  type,
  language = 'auto',
  brief,
  contract,
  goalHints,
  materials,
}) {
  const config = requireConfiguredConfig();
  const cleanTopic = validateTopicAndType(topic, type);
  const cleanBrief = normalizeBrief(brief);
  const cleanContract = sanitizeContractContext(contract);
  const cleanHints = sanitizeGoalHints(goalHints);
  const cleanMaterials = sanitizeMaterials(materials);
  const scope = classifyLearningScope(cleanTopic);
  const research = config.researchEnabled
    ? await collectResearch(cleanTopic, scope, {
        language: resolveLanguage(language, cleanTopic),
        timeoutMs: config.researchTimeoutMs,
        maxSources: config.researchMaxSources,
      })
    : { scope, label: scope.label, sources: [] };
  const messages = buildOutlineMessages(cleanTopic, type, language, research, cleanBrief, {
    contract: cleanContract,
    goalHints: cleanHints,
    materials: cleanMaterials,
  });
  const item = await generateJsonWithRepair({
    config,
    messages,
    normalize: (payload) => {
      const normalized = normalizeOutlineItem(type, payload, cleanTopic, language);
      return cleanBrief ? { ...normalized, brief: cleanBrief } : normalized;
    },
    invalidLabel: 'an outline',
    budgetMs: 150_000,
  });
  return { item, model: config.model, research: { scope: scope.kind, sources: research.sources } };
}

/**
 * Generate a single piece of an outline: a lesson body, a roadmap milestone,
 * a guide section, or one quiz question.
 */
export async function generateDetailWithLlm(input) {
  const config = requireConfiguredConfig();
  const request = validateDetailRequest(input);
  const scope = classifyLearningScope(request.topic);
  const shouldResearch = config.researchEnabled && request.target.kind !== 'quiz-question';
  const research = shouldResearch
    ? await collectResearch(request.topic, scope, {
        language: request.language,
        timeoutMs: config.researchTimeoutMs,
        maxSources: config.researchMaxSources,
      })
    : { scope, label: scope.label, sources: [] };
  const messages = buildDetailMessages(request, research);
  const detail = await generateJsonWithRepair({
    config,
    messages,
    normalize: (payload) => normalizeDetailChunk(request.target.kind, payload, request.language),
    invalidLabel: 'a detail chunk',
    budgetMs: 150_000,
  });
  if (request.target.kind === 'lesson' && Array.isArray(detail.sections)) {
    const allowedImages = new Set(
      research.sources
        .map((source) => source.imageUrl)
        .filter((url) => typeof url === 'string' && url),
    );
    detail.sections = detail.sections.map((section) => {
      if (!section.figure || allowedImages.has(section.figure.url)) return section;
      const copy = { ...section };
      delete copy.figure;
      return copy;
    });
  }
  const publicSources = research.sources.map((source) => ({
    title: source.title,
    url: source.url,
    description: source.excerpt.slice(0, 220),
    kind: 'public',
  }));
  const materialSources = [];
  for (const material of request.materials ?? []) {
    for (const chunk of material.chunks.slice(0, 2)) {
      materialSources.push({
        title: material.title,
        ...(material.url ? { url: material.url } : {}),
        description: chunk.text.slice(0, 220),
        locator: chunk.locator,
        quote: chunk.text.slice(0, 220),
        kind: 'material',
      });
    }
  }
  if (request.target.kind === 'lesson' && materialSources.length > 0) {
    detail.sources = [...materialSources, ...(detail.sources ?? []), ...publicSources];
  } else if (request.target.kind === 'lesson' && publicSources.length > 0) {
    detail.sources = [...(detail.sources ?? []), ...publicSources];
  }
  return { detail, model: config.model, research: { scope: scope.kind, sources: research.sources } };
}

/**
 * Generate a post-lesson question set and suggested follow-up questions from
 * the lesson outline.
 */
export async function generateExercisesWithLlm(input) {
  const config = requireConfiguredConfig();
  const request = validateExerciseRequest(input);
  const messages = buildExerciseMessages(request);
  const result = await generateJsonWithRepair({
    config,
    messages,
    normalize: normalizeExerciseSet,
    invalidLabel: 'an exercise set',
    budgetMs: 120_000,
  });
  return {
    exercises: result.exercises,
    followUpQuestions: result.followUpQuestions,
    model: config.model,
  };
}

function normalizePracticeReview(payload) {
  const raw =
    payload && typeof payload === 'object' && !Array.isArray(payload) && payload.review && typeof payload.review === 'object'
      ? payload.review
      : payload;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new LlmOutputError('Practice feedback must be a JSON object.');
  }
  if (!['correct', 'partial', 'incorrect'].includes(raw.verdict)) {
    throw new LlmOutputError('Practice feedback needs a valid verdict.');
  }
  const scoreValue = Number(raw.score);
  if (!Number.isFinite(scoreValue)) {
    throw new LlmOutputError('Practice feedback needs a numeric score.');
  }
  const feedback = cleanString(raw.feedback, 1200);
  if (!feedback) {
    throw new LlmOutputError('Practice feedback needs a short comment.');
  }
  const list = (value) =>
    Array.isArray(value)
      ? value
          .filter((entry) => typeof entry === 'string' && entry.trim())
          .map((entry) => entry.trim().slice(0, 300))
          .slice(0, 4)
      : [];
  const strengths = list(raw.strengths);
  const improvements = list(raw.improvements);
  return {
    verdict: raw.verdict,
    score: Math.min(100, Math.max(0, Math.round(scoreValue))),
    feedback,
    ...(strengths.length > 0 ? { strengths } : {}),
    ...(improvements.length > 0 ? { improvements } : {}),
  };
}

/** Grade a practice-task submission against the lesson's structured task. */
export async function reviewPracticeWithLlm(input) {
  const config = requireConfiguredConfig();
  const request = validatePracticeReviewRequest(input);
  const messages = buildPracticeReviewMessages(request);
  const review = await generateJsonWithRepair({
    config,
    messages,
    normalize: normalizePracticeReview,
    invalidLabel: 'practice feedback',
    budgetMs: 60_000,
  });
  return { review, model: config.model };
}

/** Answer a follow-up question in the context of the current lesson. */
export async function generateChatReply(input) {
  const config = requireConfiguredConfig();
  const request = validateChatRequest(input);
  const messages = buildChatMessages(request);
  const chatConfig = {
    ...config,
    timeoutMs: Math.min(config.timeoutMs, 45_000),
  };
  const reply = await requestChatCompletionWithGrowth(messages, chatConfig, {
    jsonMode: false,
  });
  const text = cleanString(reply, 6000);
  if (!text) {
    throw new LlmServiceError('The LLM provider returned an empty response.', {
      code: 'llm_empty',
      status: 502,
    });
  }
  return { reply: text, model: config.model };
}
