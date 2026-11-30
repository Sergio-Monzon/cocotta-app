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
      ['ACCOUNT_NOT_FOUND', 'ACCOUNT_NOT_FOUND'],
      ['AUTHORIZATION_MALFORMED', 'AUTHORIZATION_MALFORMED'],
      ['AUTHORIZATION_MISSING', 'AUTHORIZATION_MISSING'],
      ['CURRENT_ACCOUNT_MISSING', 'CURRENT_ACCOUNT_MISSING'],
      ['DATABASE_URL_INVALID', 'DATABASE_URL_INVALID'],
      ['DATABASE_URL_MISSING', 'DATABASE_URL_MISSING'],
      ['EMAIL_NOT_VERIFIED', 'EMAIL_NOT_VERIFIED'],
      ['IDENTITY_EMAIL_EXISTS', 'IDENTITY_EMAIL_EXISTS'],
      ['IDENTITY_PROVIDER_FAILED', 'IDENTITY_PROVIDER_FAILED'],
      ['IDENTITY_PROVIDER_UNAVAILABLE', 'IDENTITY_PROVIDER_UNAVAILABLE'],
      ['IDENTITY_TOKEN_EXPIRED', 'IDENTITY_TOKEN_EXPIRED'],
      ['IDENTITY_TOKEN_INVALID', 'IDENTITY_TOKEN_INVALID'],
      ['IDENTITY_TOKEN_REVOKED', 'IDENTITY_TOKEN_REVOKED'],
      ['IDENTITY_USER_NOT_FOUND', 'IDENTITY_USER_NOT_FOUND'],
    ]);
  });

  it('holds only codes that a CodedError accepts', () => {
    for (const code of Object.values(CODES)) expect(new CodedError(code).code).toBe(code);
  });
});
