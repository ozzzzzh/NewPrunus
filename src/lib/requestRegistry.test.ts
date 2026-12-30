import { describe, expect, it } from 'vitest';
import { dedupeRequest, hasInflightRequest } from './requestRegistry';

describe('dedupeRequest', () => {
  it('shares one promise for concurrent callers with the same key', async () => {
    let calls = 0;
    const factory = async () => {
      calls += 1;
      await Promise.resolve();
      return 42;
    };
    const first = dedupeRequest('detail:a', factory);
    const second = dedupeRequest('detail:a', factory);
    expect(second).toBe(first);
    expect(hasInflightRequest('detail:a')).toBe(true);
    await expect(first).resolves.toBe(42);
    expect(calls).toBe(1);
    expect(hasInflightRequest('detail:a')).toBe(false);
  });

  it('starts a new request after the previous one settled', async () => {
    const first = dedupeRequest('detail:b', async () => 'one');
    await expect(first).resolves.toBe('one');
    const second = dedupeRequest('detail:b', async () => 'two');
    await expect(second).resolves.toBe('two');
  });

  it('cleans up after a rejected request so it can be retried', async () => {
    await expect(
      dedupeRequest('detail:c', async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(hasInflightRequest('detail:c')).toBe(false);
    await expect(dedupeRequest('detail:c', async () => 'ok')).resolves.toBe('ok');
  });
});
