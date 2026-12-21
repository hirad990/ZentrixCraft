import { describe, expect, it } from 'vitest';
import { rateLimit } from '../backend/functions/zentrix-api/src/security.js';

describe('ticket creation rate limit', () => {
  it('allows five requests per hour and rejects the sixth', () => {
    const key = `ticket-create:test-case-one`;
    for (let index = 0; index < 5; index += 1) {
      expect(rateLimit(key, 5, 60 * 60 * 1000, 1_000 + index).allowed).toBe(true);
    }
    expect(rateLimit(key, 5, 60 * 60 * 1000, 1_010)).toMatchObject({ allowed: false, remaining: 0 });
  });

  it('keeps rate limits isolated by user and resets after the window', () => {
    const userOne = `ticket-create:user-one`;
    const userTwo = `ticket-create:user-two`;
    expect(rateLimit(userOne, 1, 60_000, 0).allowed).toBe(true);
    expect(rateLimit(userTwo, 1, 60_000, 0).allowed).toBe(true);
    expect(rateLimit(userOne, 1, 60_000, 60_001).allowed).toBe(true);
  });
});
