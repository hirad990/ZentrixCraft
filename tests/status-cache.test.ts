import { describe, expect, it } from 'vitest';
import { createStatusCache } from '../backend/functions/zentrix-api/src/status-cache.js';

describe('Minecraft status cache', () => {
  it('serves a cached status for thirty seconds then expires it', () => {
    let now = 100;
    const cache = createStatusCache<{ online: boolean }>(30_000, () => now);
    expect(cache.get()).toBeNull();
    cache.set({ online: true });
    now = 30_099;
    expect(cache.get()).toEqual({ online: true });
    now = 30_100;
    expect(cache.get()).toBeNull();
  });

  it('replaces values and supports explicit invalidation', () => {
    const cache = createStatusCache<string>(30_000);
    cache.set('online');
    cache.set('offline');
    expect(cache.get()).toBe('offline');
    cache.clear();
    expect(cache.get()).toBeNull();
  });
});
