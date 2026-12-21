import { describe, expect, it } from 'vitest';
import { canManageRole, hasMinimumRole } from '../lib/rbac';
import { USER_ROLES } from '../lib/types';

describe('server role hierarchy policy', () => {
  it('orders every role from player to owner', () => {
    for (let index = 0; index < USER_ROLES.length; index += 1) {
      for (let minimum = 0; minimum < USER_ROLES.length; minimum += 1) {
        expect(hasMinimumRole(USER_ROLES[index], USER_ROLES[minimum])).toBe(index >= minimum);
      }
    }
  });

  it('allows only owners to manage admin and owner roles', () => {
    expect(canManageRole('OWNER', 'OWNER')).toBe(true);
    expect(canManageRole('OWNER', 'ADMIN')).toBe(true);
    expect(canManageRole('ADMIN', 'OWNER')).toBe(false);
    expect(canManageRole('ADMIN', 'ADMIN')).toBe(false);
    expect(canManageRole('ADMIN', 'MODERATOR')).toBe(true);
    expect(canManageRole('MODERATOR', 'USER')).toBe(false);
  });
});
