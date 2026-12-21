export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}
export function constantTimeSecretMatch(provided: string, expected: string): boolean;
export function hasMinimumRole(role: string, minimum: string): boolean;
export function canManageRole(actor: string, target: string): boolean;
export function rateLimit(key: string, limit: number, windowMs: number, now?: number): RateLimitDecision;
export function idempotencyHash(parts: string[]): string;
export function clientIp(headers: Record<string, string | undefined>): string;
