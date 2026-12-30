import { API_ERROR_CODES, apiErrorSchema } from '@cocotta/contracts';
import { describe, expect, it } from 'vitest';

import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import { errorAnswerOf } from '../../../src/shared/http/error-answers.js';

// Each code that the API answers with, and its status. The web reads both from the body of the
// answer (`ApiError` in `packages/contracts`), so a change here is a change of the contract.
const EXPECTED: Record<string, number> = {
  ACCOUNT_NOT_FOUND: 401,
  AUTHORIZATION_MALFORMED: 401,
  AUTHORIZATION_MISSING: 401,
  EMAIL_NOT_VERIFIED: 403,
  IDENTITY_PROVIDER_UNAVAILABLE: 503,
  IDENTITY_TOKEN_EXPIRED: 401,
  IDENTITY_TOKEN_INVALID: 401,
  IDENTITY_TOKEN_REVOKED: 401,
  REQUEST_BODY_INVALID: 400,
  REQUEST_QUERY_INVALID: 400,
  // A recipe (ADR-0015): one that breaks a rule, and one that is not there, or is not yours.
  RECIPE_INVALID: 400,
  RECIPE_NOT_FOUND: 404,
  // A public profile (ADR-0018).
  PROFILE_NOT_FOUND: 404,
  // A collection of recipes (ADR-0019).
  COLLECTION_INVALID: 400,
  COLLECTION_NOT_FOUND: 404,
  RECIPE_NOT_PUBLISHABLE: 409,
  ALLERGENS_NOT_REVIEWED: 409,
  RECIPE_CHANGED: 409,
  // A mark (ADR-0021).
  RECIPE_ALREADY_MARKED: 409,
  MARK_DAY_OVER: 409,
  REQUESTS_TOO_FAST: 429,
  RECIPES_DAILY_FULL: 429,
  PHOTOS_DAILY_FULL: 429,
  COLLECTIONS_DAILY_FULL: 429,
  MARKS_DAILY_FULL: 429,
  // A file for a route that takes none, and the photo of a recipe (ADR-0016).
  CONTENT_TYPE_UNSUPPORTED: 415,
  PHOTO_FORMAT_UNSUPPORTED: 415,
  PHOTO_TOO_LARGE: 413,
  PHOTO_UNREADABLE: 422,
  PHOTO_UPLOAD_INCOMPLETE: 408,
  PHOTO_BUSY: 503,
  PHOTO_STORAGE_UNAVAILABLE: 503,
  // The sign-up (ADR-0011): each rule of the domain, a 400, so the web shows it in its field.
  INVITATION_CODE_INVALID: 400,
  EMAIL_INVALID: 400,
  PASSWORD_TOO_SHORT: 400,
  PASSWORD_TOO_LONG: 400,
  PASSWORD_CONTAINS_CONTEXT: 400,
  ALIAS_INVALID_CHARACTERS: 400,
  ALIAS_TOO_SHORT: 400,
  ALIAS_TOO_LONG: 400,
  ALIAS_MISPLACED_DOT: 400,
  ALIAS_RESERVED: 400,
  TIME_ZONE_INVALID: 400,
  // An invitation that existed and no longer works.
  INVITATION_USED: 410,
  INVITATION_SPENT: 410,
  INVITATION_EXPIRED: 410,
  // Someone else's alias or email.
  ALIAS_UNAVAILABLE: 409,
  IDENTITY_EMAIL_EXISTS: 409,
  IDENTITY_EMAIL_EXISTS_INVITATION_SPENT: 409,
  // Two sign-ups already wait for Identity Platform on this instance: later can work.
  SIGNUP_BUSY: 503,
  ACCOUNT_DELETION_BUSY: 503,
  // The account changed its alias less than 30 local days ago (D-ALIASFREQ): the state of the
  // account, not the request, is what stands in the way, and the web shows the day from `GET /me`.
  ALIAS_CHANGE_TOO_SOON: 409,
  // The README account, whose alias nobody may change (D-READMEALIAS): the account, not the session
  // or the request, refuses it, and no other request of the same account changes that.
  ACCOUNT_PROTECTED: 403,
  // DELETE /me with a sign-in of more than 5 minutes ago (D-DELETERECENT): a 403 and not a 401, so
  // that the web asks for the password again instead of ending the session (D-DELETEAPI).
  SIGN_IN_NOT_RECENT: 403,
};

describe('errorAnswerOf', () => {
  it('answers each code of the contract with its status, and nothing else', () => {
    const answers = Object.fromEntries(
      API_ERROR_CODES.map((code) => [code, errorAnswerOf(new CodedError(code))]),
    );

    expect(answers).toEqual(
      Object.fromEntries(
        Object.entries(EXPECTED).map(([code, statusCode]) => [code, { statusCode, code }]),
      ),
    );
    for (const answer of Object.values(answers)) {
      expect(apiErrorSchema.safeParse(answer).success).toBe(true);
    }
  });

  it('only names codes that the API throws', () => {
    for (const code of API_ERROR_CODES) expect(CODES).toHaveProperty(code, code);
  });

  // They end in a 500 that Sentry receives with their code (ADR-0006).
  it.each([
    CODES.IDENTITY_PROVIDER_FAILED,
    CODES.DATABASE_URL_INVALID,
    CODES.SIGNUP_NOT_COMMITTED,
    CODES.SIGNUP_USER_ORPHANED,
    // DELETE /me could not commit after Identity Platform deleted the user (ADR-0011).
    CODES.ACCOUNT_DELETION_NOT_COMMITTED,
    // Never answered: the sign-up turns it into a 503 or a 500 (D-SIGNUPORPHAN).
    CODES.IDENTITY_UID_EXISTS,
  ])('has no answer for %s, which is not in the contract', (code) => {
    expect(errorAnswerOf(new CodedError(code))).toBeUndefined();
  });

  it('has no answer for an error that is not a coded error, also with the text of a code', () => {
    expect(errorAnswerOf(new Error(CODES.ACCOUNT_NOT_FOUND))).toBeUndefined();
    expect(errorAnswerOf({ code: CODES.ACCOUNT_NOT_FOUND })).toBeUndefined();
    expect(errorAnswerOf(undefined)).toBeUndefined();
  });
});
