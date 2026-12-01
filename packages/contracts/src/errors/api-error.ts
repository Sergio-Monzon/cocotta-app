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
