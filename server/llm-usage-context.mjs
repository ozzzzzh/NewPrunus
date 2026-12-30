import { AsyncLocalStorage } from 'node:async_hooks';

const storage = new AsyncLocalStorage();

export function createUsageStore() {
  return { calls: [] };
}

export function runWithUsageStore(store, fn) {
  return storage.run(store, fn);
}

/**
 * Called by the LLM transport after every provider response. When no usage
 * store is active (unit tests, direct service calls) this is a no-op.
 */
export function recordProviderUsage(entry) {
  const store = storage.getStore();
  if (!store || !Array.isArray(store.calls)) return;
  store.calls.push({
    inputTokens: Math.max(0, Math.round(Number(entry?.inputTokens ?? 0) || 0)),
    outputTokens: Math.max(0, Math.round(Number(entry?.outputTokens ?? 0) || 0)),
    cacheHitTokens: Math.max(0, Math.round(Number(entry?.cacheHitTokens ?? 0) || 0)),
    estimated: Boolean(entry?.estimated),
    model: typeof entry?.model === 'string' ? entry.model : null,
  });
}

export function estimateTokensFromText(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  if (!text) return 0;
  // Conservative character-based fallback for providers that omit usage.
  return Math.max(1, Math.ceil(text.length / 4));
}
