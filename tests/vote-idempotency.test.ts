import { idempotencyHash } from '../backend/functions/zentrix-api/src/security.js';
import { describe, expect, it } from 'vitest';
import { isVoteCoolingDown, nextVoteStreak } from '../backend/functions/zentrix-api/src/vote-policy.js';

describe('vote idempotency and streak policy', () => {
  it('produces the same stable key for a retried request', () => {
    const request = ['player-17', 'minecraft-mp', 'request-uuid'];
    expect(idempotencyHash(request)).toBe(idempotencyHash([...request]));
    expect(idempotencyHash(request)).not.toBe(idempotencyHash(['player-17', 'topg', 'request-uuid']));
  });

  it('rejects a second vote from the same user inside the twelve-hour cooldown', () => {
    const now = Date.parse('2026-12-19T12:00:00.000Z');
    expect(isVoteCoolingDown('2026-12-19T01:00:00.000Z', now)).toBe(true);
    expect(isVoteCoolingDown('2026-12-19T00:00:00.000Z', now)).toBe(false);
  });

  it('increments once on the next consecutive UTC day, not on multiple votes in one day', () => {
    const now = Date.parse('2026-12-19T12:00:00.000Z');
    expect(nextVoteStreak('2026-12-19T08:00:00.000Z', 4, now)).toBe(4);
    expect(nextVoteStreak('2026-12-18T12:00:00.000Z', 4, now)).toBe(5);
    expect(nextVoteStreak('2026-12-17T23:59:59.000Z', 4, now)).toBe(1);
  });
});
