// The codes of the errors that the API throws (ADR-0006, ADR-0008). Each one is written here, and
// every `new CodedError(...)` takes it from here, as in `new CodedError(CODES.RECIPE_NOT_FOUND)`:
// ESLint refuses anything else, also a literal. The object is frozen, so no code can be replaced
// while the API runs, and the compiler checks that each code is its own name, so a key and its code
// cannot drift apart. The web keeps its own list, with the same type
// (`apps/web/src/shared/errors/codes.ts`).

/** Each code is the same text as its name. */
type SelfNamed<T> = { readonly [K in keyof T]: K };

const codes = {
  /** `DATABASE_URL` is a URL that the API cannot use: not `postgres:`, or with no host or database. */
  DATABASE_URL_INVALID: 'DATABASE_URL_INVALID',
  /** `DATABASE_URL` is not set, or is empty, so the API has no database to work with. */
  DATABASE_URL_MISSING: 'DATABASE_URL_MISSING',
  /** Identity Platform already has a user with that email (D-EMAILEXISTS). */
  IDENTITY_EMAIL_EXISTS: 'IDENTITY_EMAIL_EXISTS',
  /** Identity Platform refused a request for a reason that has no code of its own here. */
  IDENTITY_PROVIDER_FAILED: 'IDENTITY_PROVIDER_FAILED',
  /** Identity Platform did not answer: the network failed or the request timed out. */
  IDENTITY_PROVIDER_UNAVAILABLE: 'IDENTITY_PROVIDER_UNAVAILABLE',
  /** The ID token was valid, but it has expired: it lasts an hour. */
  IDENTITY_TOKEN_EXPIRED: 'IDENTITY_TOKEN_EXPIRED',
  /** The ID token is not one that this API accepts: malformed, badly signed or of another project. */
  IDENTITY_TOKEN_INVALID: 'IDENTITY_TOKEN_INVALID',
  /** The session of the ID token ended: revoked, or its user was disabled or deleted. */
  IDENTITY_TOKEN_REVOKED: 'IDENTITY_TOKEN_REVOKED',
  /** Identity Platform has no user with that uid. */
  IDENTITY_USER_NOT_FOUND: 'IDENTITY_USER_NOT_FOUND',
} as const;

export const CODES: SelfNamed<typeof codes> = Object.freeze(codes);
