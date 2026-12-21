import type { UserRole } from '@/lib/types';

export const ROLE_LEVEL: Readonly<Record<UserRole, number>> = {
  USER: 0,
  HELPER: 1,
  MODERATOR: 2,
  ADMIN: 3,
  OWNER: 4,
};

export function hasMinimumRole(role: UserRole | null | undefined, minimum: UserRole): boolean {
  return role !== null && role !== undefined && ROLE_LEVEL[role] >= ROLE_LEVEL[minimum];
}

export function canManageRole(actor: UserRole, target: UserRole): boolean {
  if (actor === 'OWNER') return true;
  if (actor === 'ADMIN') return target !== 'OWNER' && target !== 'ADMIN';
  return false;
}
