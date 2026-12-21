export const VOTE_COOLDOWN_MS = 12 * 60 * 60 * 1000;

export function isVoteCoolingDown(lastVoteAt: string | null, now: number): boolean {
  if (!lastVoteAt) return false;
  const timestamp = Date.parse(lastVoteAt);
  return Number.isFinite(timestamp) && now - timestamp < VOTE_COOLDOWN_MS;
}

export function nextVoteStreak(lastVoteAt: string | null, currentStreak: number, now: number): number {
  if (!lastVoteAt) return 1;
  const previous = Date.parse(lastVoteAt);
  if (!Number.isFinite(previous)) return 1;
  const previousDay = new Date(previous).toISOString().slice(0, 10);
  const currentDay = new Date(now).toISOString().slice(0, 10);
  if (previousDay === currentDay) return currentStreak;
  const yesterday = new Date(now - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return previousDay === yesterday ? currentStreak + 1 : 1;
}
