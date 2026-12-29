import { z } from 'zod';

/**
 * The codes with which the API answers an error that the web can act on, each one a member of the
 * `CODES` of the API (`apps/api/src/shared/errors/codes.ts`). A new one joins this list with the
 * endpoint that answers with it, and the API refuses to compile until its status is written too.
 */
export const API_ERROR_CODES = [
  // 401: no session that the API accepts. The web sends the person to sign in again.
  'AUTHORIZATION_MISSING',
  'AUTHORIZATION_MALFORMED',
  'IDENTITY_TOKEN_INVALID',
  'IDENTITY_TOKEN_EXPIRED',
  'IDENTITY_TOKEN_REVOKED',
  'ACCOUNT_NOT_FOUND',
  // 403: the account has not verified its email yet (D-PASSWORD).
  'EMAIL_NOT_VERIFIED',
  // 503: Identity Platform did not answer. Trying again later can work.
  'IDENTITY_PROVIDER_UNAVAILABLE',
  // 400: a body, or a query, that is not the one the contract of the endpoint describes.
  'REQUEST_BODY_INVALID',
  'REQUEST_QUERY_INVALID',
  // 400: a recipe that breaks a rule of the domain, which the web checks first (ADR-0015).
  'RECIPE_INVALID',
  // 404: the account has no such recipe, also when it is someone else's.
  'RECIPE_NOT_FOUND',
  // 404: nobody with that alias has published anything, whether the alias exists or not (ADR-0018).
  'PROFILE_NOT_FOUND',
  // A collection of recipes (ADR-0019). 400: a rule of the domain, which the web checks first. 404: the
  // account has no such collection, also when it is someone else's.
  'COLLECTION_INVALID',
  'COLLECTION_NOT_FOUND',
  // 409: a public recipe (ADR-0018). It lacks the steps or the difficulty; nobody said that they
  // reviewed its allergens; or its ingredients are no longer the ones that they reviewed.
  'RECIPE_NOT_PUBLISHABLE',
  'ALLERGENS_NOT_REVIEWED',
  'RECIPE_CHANGED',
  // 409: a mark (ADR-0021). The recipe already has the one of today; or the day of the mark is over, so
  // it can no longer be withdrawn.
  'RECIPE_ALREADY_MARKED',
  'MARK_DAY_OVER',
  // 429: too many at once, or in a day (D-RATELIMIT, ADR-0017). Waiting works: a minute for the first,
  // some hours for the others.
  'REQUESTS_TOO_FAST',
  'RECIPES_DAILY_FULL',
  'PHOTOS_DAILY_FULL',
  'COLLECTIONS_DAILY_FULL',
  // 429 too: the 15 marks of the day of the account, whatever the hour (COM-3).
  'MARKS_DAILY_FULL',
  // 415: a file for a route that takes none (ADR-0016).
  'CONTENT_TYPE_UNSUPPORTED',
  // The photo of a recipe (ADR-0016). 415: not a JPEG, a PNG or a WebP, such as a HEIC. 413: more
  // than 10 MB. 422: an image that cannot be opened. 408: it stopped arriving. 503: the instance is already receiving all it
  // can, or the storage does not answer; later can work.
  'PHOTO_FORMAT_UNSUPPORTED',
  'PHOTO_TOO_LARGE',
  'PHOTO_UNREADABLE',
  'PHOTO_UPLOAD_INCOMPLETE',
  'PHOTO_BUSY',
  'PHOTO_STORAGE_UNAVAILABLE',
  // The sign-up (ADR-0011). 400: a rule of the domain, which the web shows in its field.
  'INVITATION_CODE_INVALID',
  'EMAIL_INVALID',
  'PASSWORD_TOO_SHORT',
  'PASSWORD_TOO_LONG',
  'PASSWORD_CONTAINS_CONTEXT',
  'ALIAS_INVALID_CHARACTERS',
  'ALIAS_TOO_SHORT',
  'ALIAS_TOO_LONG',
  'ALIAS_MISPLACED_DOT',
  'ALIAS_RESERVED',
  'TIME_ZONE_INVALID',
  // 410: the invitation existed and no longer signs anyone up (D-INVITECODE, D-CODEATTEMPTS).
  'INVITATION_USED',
  'INVITATION_SPENT',
  'INVITATION_EXPIRED',
  // 409: the alias or the email is someone else's. The last one is the third sign-up with an email
  // that already has an account, which also spends the code: the web shows both errors (G2 § 15,
  // c6), each in its field.
  'ALIAS_UNAVAILABLE',
  'IDENTITY_EMAIL_EXISTS',
  'IDENTITY_EMAIL_EXISTS_INVITATION_SPENT',
  // 503: the instance already runs the two sign-ups it takes at once (ADR-0011). Later can work.
  'SIGNUP_BUSY',
  // 503: the instance already runs the two deletions of accounts it takes at once (ADR-0011).
  'ACCOUNT_DELETION_BUSY',
  // 409: the alias changed less than 30 local days ago (D-ALIASFREQ). The web shows from which day
  // it can change again, which `GET /me` gives: this body carries no date (ADR-0011).
  'ALIAS_CHANGE_TOO_SOON',
  // 403: the README account, which anyone may use, keeps its alias (D-READMEALIAS), and is never
  // deleted (D-DELETE).
  'ACCOUNT_PROTECTED',
  // 403: `DELETE /me` with a sign-in of more than 5 minutes ago (D-DELETERECENT). Not a 401: the
  // session still works, and the web asks for the password again (D-DELETEAPI).
  'SIGN_IN_NOT_RECENT',
] as const;

/**
 * The body of an error answer: its HTTP status and a fixed code, and nothing else, so that it never
 * carries a token, an email or any other value of the request (ADR-0011). Any other error, such as a
 * 500 or a 404 of NestJS, has a body of its own, outside this contract.
 */
export const apiErrorSchema = z.object({
  statusCode: z.int().min(400).max(599),
  code: z.enum(API_ERROR_CODES),
});

export type ApiError = z.infer<typeof apiErrorSchema>;
export type ApiErrorCode = ApiError['code'];
