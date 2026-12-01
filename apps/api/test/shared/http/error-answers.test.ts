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
    CODES.IDENTITY_EMAIL_EXISTS,
  ])('has no answer for %s, which is not in the contract', (code) => {
    expect(errorAnswerOf(new CodedError(code))).toBeUndefined();
  });

  it('has no answer for an error that is not a coded error, also with the text of a code', () => {
    expect(errorAnswerOf(new Error(CODES.ACCOUNT_NOT_FOUND))).toBeUndefined();
    expect(errorAnswerOf({ code: CODES.ACCOUNT_NOT_FOUND })).toBeUndefined();
    expect(errorAnswerOf(undefined)).toBeUndefined();
  });
});
