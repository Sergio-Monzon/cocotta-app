import { describe, expect, it } from 'vitest';

import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';

// Every `new CodedError(...)` of the API takes its code from here, and ESLint refuses anything else
// (ADR-0008). So this object is the one place where the codes that reach Sentry are written.
describe('CODES', () => {
  it('is frozen, so that no code can be replaced while the API runs', () => {
    expect(Object.isFrozen(CODES)).toBe(true);
  });

  it('holds the codes that the API throws, each one named after itself', () => {
    expect(Object.entries(CODES)).toEqual([
      ['DATABASE_URL_INVALID', 'DATABASE_URL_INVALID'],
      ['DATABASE_URL_MISSING', 'DATABASE_URL_MISSING'],
    ]);
  });

  it('holds only codes that a CodedError accepts', () => {
    for (const code of Object.values(CODES)) expect(new CodedError(code).code).toBe(code);
  });
});
