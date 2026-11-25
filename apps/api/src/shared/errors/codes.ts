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
} as const;

export const CODES: SelfNamed<typeof codes> = Object.freeze(codes);
