import { describe, expect, it } from 'vitest';
import { constantTimeSecretMatch } from '../backend/functions/zentrix-api/src/security.js';

describe('Minecraft webhook authentication', () => {
  it('accepts a matching non-empty secret', () => {
    expect(constantTimeSecretMatch('a-long-shared-secret', 'a-long-shared-secret')).toBe(true);
  });

  it('rejects mismatched, empty and length-mismatched secrets', () => {
    expect(constantTimeSecretMatch('wrong-secret', 'a-long-shared-secret')).toBe(false);
    expect(constantTimeSecretMatch('', '')).toBe(false);
    expect(constantTimeSecretMatch('short', 'longer-secret')).toBe(false);
  });
});
