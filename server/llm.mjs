// Compatibility facade: the LLM pipeline lives in focused modules so prompts,
// normalization, transport and service orchestration can evolve independently.
export { LlmOutputError, LlmServiceError, loadEnv, getLlmConfig, getLlmStatus } from './llm-config.mjs';
export {
  buildChatMessages,
  buildDetailMessages,
  buildExerciseMessages,
  buildMessages,
  buildOutlineMessages,
  validateChatRequest,
  validateDetailRequest,
  validateExerciseRequest,
  validatePracticeReviewRequest,
  buildPracticeReviewMessages,
} from './llm-prompts.mjs';
export {
  extractJsonObject,
  normalizeDetailChunk,
  normalizeExerciseSet,
  normalizeLlmItem,
  normalizeOutlineItem,
} from './llm-normalize.mjs';
export {
  generateChatReply,
  generateDetailWithLlm,
  generateExercisesWithLlm,
  generateOutlineWithLlm,
  generateWithLlm,
  reviewPracticeWithLlm,
} from './llm-service.mjs';
