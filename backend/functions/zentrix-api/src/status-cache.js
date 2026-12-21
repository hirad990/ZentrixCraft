export function createStatusCache(ttlMs, clock = Date.now) {
  let value = null;
  let cachedAt = 0;

  return {
    get() {
      if (value !== null && clock() - cachedAt < ttlMs) return value;
      return null;
    },
    set(nextValue) {
      value = nextValue;
      cachedAt = clock();
      return value;
    },
    clear() {
      value = null;
      cachedAt = 0;
    },
  };
}
