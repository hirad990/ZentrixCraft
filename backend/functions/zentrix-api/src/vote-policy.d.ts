export const VOTE_COOLDOWN_MS: number;
export function isVoteCoolingDown(lastVoteAt: string | null, now: number): boolean;
export function nextVoteStreak(lastVoteAt: string | null, currentStreak: number, now: number): number;
