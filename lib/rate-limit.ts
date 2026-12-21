export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(limit: number, windowMs: number) {
  const buckets = new Map<string, Bucket>();

  return (key: string, now: number): RateLimitResult => {
    const current = buckets.get(key);
    if (!current || now >= current.resetAt) {
      const next = { count: 1, resetAt: now + windowMs };
      buckets.set(key, next);
      return { allowed: true, remaining: limit - 1, resetAt: next.resetAt };
    }

    if (current.count >= limit) {
      return { allowed: false, remaining: 0, resetAt: current.resetAt };
    }

    current.count += 1;
    return { allowed: true, remaining: limit - current.count, resetAt: current.resetAt };
  };
}
