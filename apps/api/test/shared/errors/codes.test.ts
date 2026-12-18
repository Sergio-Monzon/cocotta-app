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
      ['ACCOUNT_DELETION_BUSY', 'ACCOUNT_DELETION_BUSY'],
      ['ACCOUNT_DELETION_NOT_COMMITTED', 'ACCOUNT_DELETION_NOT_COMMITTED'],
      ['ACCOUNT_NOT_FOUND', 'ACCOUNT_NOT_FOUND'],
      ['ACCOUNT_PROTECTED', 'ACCOUNT_PROTECTED'],
      ['ALIAS_CHANGE_TOO_SOON', 'ALIAS_CHANGE_TOO_SOON'],
      ['ALIAS_INVALID_CHARACTERS', 'ALIAS_INVALID_CHARACTERS'],
      ['ALIAS_MISPLACED_DOT', 'ALIAS_MISPLACED_DOT'],
      ['ALIAS_RESERVED', 'ALIAS_RESERVED'],
      ['ALIAS_TOO_LONG', 'ALIAS_TOO_LONG'],
      ['ALIAS_TOO_SHORT', 'ALIAS_TOO_SHORT'],
      ['ALIAS_UNAVAILABLE', 'ALIAS_UNAVAILABLE'],
      ['AUTHORIZATION_MALFORMED', 'AUTHORIZATION_MALFORMED'],
      ['AUTHORIZATION_MISSING', 'AUTHORIZATION_MISSING'],
      ['CURRENT_ACCOUNT_MISSING', 'CURRENT_ACCOUNT_MISSING'],
      ['DATABASE_URL_INVALID', 'DATABASE_URL_INVALID'],
      ['DATABASE_URL_MISSING', 'DATABASE_URL_MISSING'],
      ['DEMO_PASSWORD_NOT_DRAWN', 'DEMO_PASSWORD_NOT_DRAWN'],
      ['EMAIL_INVALID', 'EMAIL_INVALID'],
      ['EMAIL_NOT_VERIFIED', 'EMAIL_NOT_VERIFIED'],
      ['IDENTITY_EMAIL_EXISTS', 'IDENTITY_EMAIL_EXISTS'],
      ['IDENTITY_EMAIL_EXISTS_INVITATION_SPENT', 'IDENTITY_EMAIL_EXISTS_INVITATION_SPENT'],
      ['IDENTITY_PROVIDER_FAILED', 'IDENTITY_PROVIDER_FAILED'],
      ['IDENTITY_PROVIDER_UNAVAILABLE', 'IDENTITY_PROVIDER_UNAVAILABLE'],
      ['IDENTITY_TOKEN_EXPIRED', 'IDENTITY_TOKEN_EXPIRED'],
      ['IDENTITY_TOKEN_INVALID', 'IDENTITY_TOKEN_INVALID'],
      ['IDENTITY_TOKEN_REVOKED', 'IDENTITY_TOKEN_REVOKED'],
      ['IDENTITY_UID_EXISTS', 'IDENTITY_UID_EXISTS'],
      ['IDENTITY_USER_NOT_FOUND', 'IDENTITY_USER_NOT_FOUND'],
      ['INVITATION_CODE_INVALID', 'INVITATION_CODE_INVALID'],
      ['INVITATION_EXPIRED', 'INVITATION_EXPIRED'],
      ['INVITATION_SPENT', 'INVITATION_SPENT'],
      ['INVITATION_USED', 'INVITATION_USED'],
      ['PASSWORD_CONTAINS_CONTEXT', 'PASSWORD_CONTAINS_CONTEXT'],
      ['PASSWORD_TOO_LONG', 'PASSWORD_TOO_LONG'],
      ['PASSWORD_TOO_SHORT', 'PASSWORD_TOO_SHORT'],
      ['REQUEST_BODY_INVALID', 'REQUEST_BODY_INVALID'],
      ['REQUEST_QUERY_INVALID', 'REQUEST_QUERY_INVALID'],
      ['SIGN_IN_NOT_RECENT', 'SIGN_IN_NOT_RECENT'],
      ['SIGNUP_BUSY', 'SIGNUP_BUSY'],
      ['SIGNUP_NOT_COMMITTED', 'SIGNUP_NOT_COMMITTED'],
      ['SIGNUP_USER_ORPHANED', 'SIGNUP_USER_ORPHANED'],
      ['TIME_ZONE_INVALID', 'TIME_ZONE_INVALID'],
    ]);
  });

  it('holds only codes that a CodedError accepts', () => {
    for (const code of Object.values(CODES)) expect(new CodedError(code).code).toBe(code);
  });
});
