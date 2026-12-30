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
  [CODES.REQUEST_BODY_INVALID]: 400,
  [CODES.REQUEST_QUERY_INVALID]: 400,
  // A recipe (ADR-0015). One of someone else answers the same 404 as one that never was.
  [CODES.RECIPE_INVALID]: 400,
  [CODES.RECIPE_NOT_FOUND]: 404,
  // A profile with nothing published answers the same as an alias that never was (ADR-0018).
  [CODES.PROFILE_NOT_FOUND]: 404,
  // A collection of recipes (ADR-0019), as with a recipe.
  [CODES.COLLECTION_INVALID]: 400,
  [CODES.COLLECTION_NOT_FOUND]: 404,
  // A public recipe (ADR-0018): the request is fine, and the recipe as it is saved does not take it.
  [CODES.RECIPE_NOT_PUBLISHABLE]: 409,
  [CODES.ALLERGENS_NOT_REVIEWED]: 409,
  [CODES.RECIPE_CHANGED]: 409,
  // A mark (ADR-0021): the recipe already has that of today, or its day is over.
  [CODES.RECIPE_ALREADY_MARKED]: 409,
  [CODES.MARK_DAY_OVER]: 409,
  // Too many, at once or in a day (D-RATELIMIT): the same request works later.
  [CODES.REQUESTS_TOO_FAST]: 429,
  [CODES.RECIPES_DAILY_FULL]: 429,
  [CODES.PHOTOS_DAILY_FULL]: 429,
  [CODES.COLLECTIONS_DAILY_FULL]: 429,
  [CODES.MARKS_DAILY_FULL]: 429,
  // A file for a route that takes none, and the photo of a recipe (ADR-0016).
  [CODES.CONTENT_TYPE_UNSUPPORTED]: 415,
  [CODES.PHOTO_FORMAT_UNSUPPORTED]: 415,
  [CODES.PHOTO_TOO_LARGE]: 413,
  [CODES.PHOTO_UNREADABLE]: 422,
  [CODES.PHOTO_UPLOAD_INCOMPLETE]: 408,
  [CODES.PHOTO_BUSY]: 503,
  [CODES.PHOTO_STORAGE_UNAVAILABLE]: 503,
  // The sign-up (ADR-0011). A rule of the domain: the request itself is wrong.
  [CODES.INVITATION_CODE_INVALID]: 400,
  [CODES.EMAIL_INVALID]: 400,
  [CODES.PASSWORD_TOO_SHORT]: 400,
  [CODES.PASSWORD_TOO_LONG]: 400,
  [CODES.PASSWORD_CONTAINS_CONTEXT]: 400,
  [CODES.ALIAS_INVALID_CHARACTERS]: 400,
  [CODES.ALIAS_TOO_SHORT]: 400,
  [CODES.ALIAS_TOO_LONG]: 400,
  [CODES.ALIAS_MISPLACED_DOT]: 400,
  [CODES.ALIAS_RESERVED]: 400,
  [CODES.TIME_ZONE_INVALID]: 400,
  // The invitation existed, and no longer works: sending it again will not change that.
  [CODES.INVITATION_USED]: 410,
  [CODES.INVITATION_SPENT]: 410,
  [CODES.INVITATION_EXPIRED]: 410,
  // What the person asked for belongs to someone else.
  [CODES.ALIAS_UNAVAILABLE]: 409,
  [CODES.IDENTITY_EMAIL_EXISTS]: 409,
  [CODES.IDENTITY_EMAIL_EXISTS_INVITATION_SPENT]: 409,
  // Two sign-ups already wait for Identity Platform on this instance: later can work.
  [CODES.SIGNUP_BUSY]: 503,
  // Two deletions already wait for Identity Platform on this instance: later can work.
  [CODES.ACCOUNT_DELETION_BUSY]: 503,
  // `PATCH /me/alias` within the 30 days (D-ALIASFREQ): a conflict with the state of the account,
  // which no change to the request fixes (ADR-0011).
  [CODES.ALIAS_CHANGE_TOO_SOON]: 409,
  // The README account refuses what it protects, whoever holds its session (D-READMEALIAS): the
  // account forbids it, and no change to the request or wait will lift that (ADR-0011).
  [CODES.ACCOUNT_PROTECTED]: 403,
  // `DELETE /me` with a sign-in of more than 5 minutes ago (D-DELETERECENT). A 403 and not a 401:
  // the session is fine, and the web asks for the password again instead of ending it (D-DELETEAPI).
  [CODES.SIGN_IN_NOT_RECENT]: 403,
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
