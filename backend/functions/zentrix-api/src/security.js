import { timingSafeEqual, createHash } from 'node:crypto';
import { ROLE_LEVEL } from './config.js';

const windows = new Map();

export function constantTimeSecretMatch(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string' || expected.length === 0) return false;
  const candidate = Buffer.from(provided);
  const target = Buffer.from(expected);
  if (candidate.length !== target.length) return false;
  return timingSafeEqual(candidate, target);
}

export function hasMinimumRole(role, minimum) {
  return Object.hasOwn(ROLE_LEVEL, role) && Object.hasOwn(ROLE_LEVEL, minimum) && ROLE_LEVEL[role] >= ROLE_LEVEL[minimum];
}

export function canManageRole(actor, target) {
  if (actor === 'OWNER') return true;
  if (actor === 'ADMIN') return target !== 'OWNER' && target !== 'ADMIN';
  return false;
}

export function rateLimit(key, limit, windowMs, now = Date.now()) {
  const bucket = windows.get(key);
  if (!bucket || now >= bucket.resetAt) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, resetAt: now + windowMs };
  }
  if (bucket.count >= limit) return { allowed: false, remaining: 0, resetAt: bucket.resetAt };
  bucket.count += 1;
  return { allowed: true, remaining: limit - bucket.count, resetAt: bucket.resetAt };
}

export function idempotencyHash(parts) {
  return createHash('sha256').update(parts.join(':')).digest('hex');
}

export function clientIp(headers) {
  const forwarded = headers['x-forwarded-for'] || headers['x-real-ip'] || '';
  return String(forwarded).split(',')[0].trim().slice(0, 64) || 'unknown';
}
