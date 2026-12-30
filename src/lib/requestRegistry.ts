/**
 * Deduplicates expensive in-flight requests (LLM detail/exercise generation)
 * across remounts, StrictMode double effects and lesson switches. The promise
 * is intentionally not aborted when a view unmounts: callers merge results by
 * stable ids so background work is not wasted.
 */
const inflight = new Map<string, Promise<unknown>>();

export function dedupeRequest<T>(key: string, factory: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const promise = Promise.resolve()
    .then(factory)
    .finally(() => {
      if (inflight.get(key) === promise) inflight.delete(key);
    });

  inflight.set(key, promise);
  return promise;
}

export function hasInflightRequest(key: string): boolean {
  return inflight.has(key);
}
