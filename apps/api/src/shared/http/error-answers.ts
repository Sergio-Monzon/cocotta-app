import type { ApiError, ApiErrorCode } from '@cocotta/contracts';

import { codeOf } from '../errors/coded-error.js';
import { CODES } from '../errors/codes.js';

/**
 * The status of each code of the contract (`ApiError`): one place for the whole API. The keys are
 * members of `CODES`, and `satisfies` makes the compiler refuse a code of the contract with no
 * status, or a status for a code that is not in the contract.
 */
const STATUS = {
  [CODES.AUTHORIZATION_MISSING]: 401,
  [CODES.AUTHORIZATION_MALFORMED]: 401,
  [CODES.IDENTITY_TOKEN_INVALID]: 401,
  [CODES.IDENTITY_TOKEN_EXPIRED]: 401,
  [CODES.IDENTITY_TOKEN_REVOKED]: 401,
  [CODES.ACCOUNT_NOT_FOUND]: 401,
  [CODES.EMAIL_NOT_VERIFIED]: 403,
  [CODES.IDENTITY_PROVIDER_UNAVAILABLE]: 503,
} as const satisfies Record<ApiErrorCode, number>;

function isAnswered(code: string): code is ApiErrorCode {
  return Object.hasOwn(STATUS, code);
}

/**
 * The answer to `exception`, if it is a coded error whose code is in the contract: its status and
 * its code, and nothing else. `undefined` for anything else, which ends in a 500.
 */
export function errorAnswerOf(exception: unknown): ApiError | undefined {
  const code = codeOf(exception);
  if (code === undefined || !isAnswered(code)) return undefined;
  return { statusCode: STATUS[code], code };
}
