// The codes of the errors that the API throws (ADR-0006, ADR-0008). Each one is written here, and
// every `new CodedError(...)` takes it from here, as in `new CodedError(CODES.RECIPE_NOT_FOUND)`:
// ESLint refuses anything else, also a literal. The object is frozen, so no code can be replaced
// while the API runs, and the compiler checks that each code is its own name, so a key and its code
// cannot drift apart. The web keeps its own list, with the same type
// (`apps/web/src/shared/errors/codes.ts`).

/** Each code is the same text as its name. */
type SelfNamed<T> = { readonly [K in keyof T]: K };

const codes = {
  /**
   * This instance was already running the two deletions it takes at once, as the sign-up does, so
   * that a slow Identity Platform cannot take every connection of the pool (ADR-0011). Nothing was
   * touched: later can work.
   */
  ACCOUNT_DELETION_BUSY: 'ACCOUNT_DELETION_BUSY',
  /**
   * `DELETE /me` could not commit after Identity Platform deleted the user (ADR-0011): the row
   * stays, with no user to sign in or to try again with. For Sentry, with no uid (D-SENTRY).
   */
  ACCOUNT_DELETION_NOT_COMMITTED: 'ACCOUNT_DELETION_NOT_COMMITTED',
  /** Identity Platform accepted the token, but no account here has its uid (ADR-0011). */
  ACCOUNT_NOT_FOUND: 'ACCOUNT_NOT_FOUND',
  /**
   * The README account, whose password anyone may hold, refuses what it marks as protected: its
   * alias never changes (D-READMEALIAS), and it is never deleted (D-DELETE).
   */
  ACCOUNT_PROTECTED: 'ACCOUNT_PROTECTED',
  /**
   * The account changed its alias, or signed up, less than 30 local days ago (D-ALIASFREQ,
   * D-ALIASFIRST). `GET /me` says from which day it can.
   */
  ALIAS_CHANGE_TOO_SOON: 'ALIAS_CHANGE_TOO_SOON',
  /** The alias has a character outside the 39 that PO-21.2 allows (ADR-0013). */
  ALIAS_INVALID_CHARACTERS: 'ALIAS_INVALID_CHARACTERS',
  /** The alias has a dot at the start, at the end, or two in a row (D-ALIASLEN). */
  ALIAS_MISPLACED_DOT: 'ALIAS_MISPLACED_DOT',
  /** The alias is, or is confusable with, a reserved one, or holds the brand (D-ALIASBRAND). */
  ALIAS_RESERVED: 'ALIAS_RESERVED',
  /** The alias has more than 24 characters (PO-15). */
  ALIAS_TOO_LONG: 'ALIAS_TOO_LONG',
  /** The alias has fewer than 3 characters (D-ALIASLEN). */
  ALIAS_TOO_SHORT: 'ALIAS_TOO_SHORT',
  /** The key of the alias is taken: an active alias, a retired one, or one confusable with either. */
  ALIAS_UNAVAILABLE: 'ALIAS_UNAVAILABLE',
  /** Nobody said that they reviewed the allergens of a public recipe (D-ALLERGENCHECK). */
  ALLERGENS_NOT_REVIEWED: 'ALLERGENS_NOT_REVIEWED',
  /** The request has an `Authorization` header, but not `Bearer <token>`. */
  AUTHORIZATION_MALFORMED: 'AUTHORIZATION_MALFORMED',
  /** The request has no `Authorization` header, on a route that needs a session. */
  AUTHORIZATION_MISSING: 'AUTHORIZATION_MISSING',
  /** The collection breaks a rule of the domain, such as having no name (UXP-4). */
  COLLECTION_INVALID: 'COLLECTION_INVALID',
  /** The account has no such collection: it never was, it was deleted or it is someone else's. */
  COLLECTION_NOT_FOUND: 'COLLECTION_NOT_FOUND',
  /** The account already created 50 collections in the last 24 hours (D-RATELIMIT). */
  COLLECTIONS_DAILY_FULL: 'COLLECTIONS_DAILY_FULL',
  /** The body is a file, and only the photo of a recipe takes one (ADR-0016). */
  CONTENT_TYPE_UNSUPPORTED: 'CONTENT_TYPE_UNSUPPORTED',
  /** A route asked for the current account where the guard gave none: a public route. A bug. */
  CURRENT_ACCOUNT_MISSING: 'CURRENT_ACCOUNT_MISSING',
  /** `DATABASE_URL` is a URL that the API cannot use: not `postgres:`, or with no host or database. */
  DATABASE_URL_INVALID: 'DATABASE_URL_INVALID',
  /** `DATABASE_URL` is not set, or is empty, so the API has no database to work with. */
  DATABASE_URL_MISSING: 'DATABASE_URL_MISSING',
  /**
   * The script of the demo accounts drew ten passwords for a private account, and each one held a
   * word of its context (D-PASSWORDWORDS). With 120 random bits, it does not happen (T9).
   */
  DEMO_PASSWORD_NOT_DRAWN: 'DEMO_PASSWORD_NOT_DRAWN',
  /** The email does not have the shape of an address that Identity Platform takes (ADR-0011). */
  EMAIL_INVALID: 'EMAIL_INVALID',
  /** The account has not verified its email yet, and the route asks for it (D-PASSWORD). */
  EMAIL_NOT_VERIFIED: 'EMAIL_NOT_VERIFIED',
  /** Identity Platform already has a user with that email (D-EMAILEXISTS). */
  IDENTITY_EMAIL_EXISTS: 'IDENTITY_EMAIL_EXISTS',
  /**
   * Identity Platform already has a user with that email, and this was the third sign-up with such an
   * email, which spent the code (D-CODEATTEMPTS): both errors at once.
   */
  IDENTITY_EMAIL_EXISTS_INVITATION_SPENT: 'IDENTITY_EMAIL_EXISTS_INVITATION_SPENT',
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
  /**
   * Identity Platform already has a user with that uid. The API generates each one at random, so
   * only a resend of the SDK whose first answer was lost can meet it: the sign-up deletes that user
   * and never answers with this code (D-SIGNUPORPHAN).
   */
  IDENTITY_UID_EXISTS: 'IDENTITY_UID_EXISTS',
  /** Identity Platform has no user with that uid. */
  IDENTITY_USER_NOT_FOUND: 'IDENTITY_USER_NOT_FOUND',
  /** The invitation code does not have its form, or no invitation has it (D-INVITECODE). */
  INVITATION_CODE_INVALID: 'INVITATION_CODE_INVALID',
  /** The invitation expired: 14 days after it was created (D-INVITECODE). */
  INVITATION_EXPIRED: 'INVITATION_EXPIRED',
  /** Three sign-ups with an email that already had an account spent the invitation (D-CODEATTEMPTS). */
  INVITATION_SPENT: 'INVITATION_SPENT',
  /** The invitation already signed someone up (D-INVITECODE). */
  INVITATION_USED: 'INVITATION_USED',
  /** The day of the mark ended more than 30 minutes ago, so nobody withdraws it any more (PO-23.A). */
  MARK_DAY_OVER: 'MARK_DAY_OVER',
  /** The account already made its 15 marks of the day, also counting the withdrawn ones (COM-3). */
  MARKS_DAILY_FULL: 'MARKS_DAILY_FULL',
  /** The password holds «cocotta», the alias or the email (D-PASSWORDWORDS). */
  PASSWORD_CONTAINS_CONTEXT: 'PASSWORD_CONTAINS_CONTEXT',
  /** The password has more than 4,096 characters (ADR-0011). */
  PASSWORD_TOO_LONG: 'PASSWORD_TOO_LONG',
  /** The password has fewer than 15 characters (D-PASSWORD15). */
  PASSWORD_TOO_SHORT: 'PASSWORD_TOO_SHORT',
  /** This instance was already receiving all the photos it takes at once. Later can work (ADR-0016). */
  PHOTO_BUSY: 'PHOTO_BUSY',
  /** The content is not a JPEG, a PNG or a WebP, whatever the request says it is (D-PHOTOS). */
  PHOTO_FORMAT_UNSUPPORTED: 'PHOTO_FORMAT_UNSUPPORTED',
  /** `PHOTO_STORAGE_SECRET_KEY` is not set, or has spaces or a line break around it. */
  PHOTO_STORAGE_SECRET_KEY_INVALID: 'PHOTO_STORAGE_SECRET_KEY_INVALID',
  /** The storage did not answer, or refused to store or delete a file (ADR-0016). */
  PHOTO_STORAGE_UNAVAILABLE: 'PHOTO_STORAGE_UNAVAILABLE',
  /** The photo has more than 10 MB (D-PHOTOS). */
  PHOTO_TOO_LARGE: 'PHOTO_TOO_LARGE',
  /** It starts as an image, and cannot be opened: it is cut, broken or too much to open. */
  PHOTO_UNREADABLE: 'PHOTO_UNREADABLE',
  /** The photo stopped arriving: the page was closed, the network failed or it took too long. */
  PHOTO_UPLOAD_INCOMPLETE: 'PHOTO_UPLOAD_INCOMPLETE',
  /** The account already stored 100 photos in the last 24 hours (D-RATELIMIT). */
  PHOTOS_DAILY_FULL: 'PHOTOS_DAILY_FULL',
  /** Nobody with that alias has published anything, whether the alias exists or not (ADR-0018). */
  PROFILE_NOT_FOUND: 'PROFILE_NOT_FOUND',
  /** The account already marked this recipe today (PO-22.1). */
  RECIPE_ALREADY_MARKED: 'RECIPE_ALREADY_MARKED',
  /** The ingredients of the recipe are no longer the ones that its author reviewed (ADR-0018). */
  RECIPE_CHANGED: 'RECIPE_CHANGED',
  /** The recipe breaks a rule of the domain, such as having no title (D-RECIPELIMITS). */
  RECIPE_INVALID: 'RECIPE_INVALID',
  /** The account has no such recipe: it never was, it was deleted or it is someone else's. */
  RECIPE_NOT_FOUND: 'RECIPE_NOT_FOUND',
  /** A public recipe needs its steps and its difficulty (UXP-2). */
  RECIPE_NOT_PUBLISHABLE: 'RECIPE_NOT_PUBLISHABLE',
  /** The account already created 50 recipes in the last 24 hours (D-RATELIMIT). */
  RECIPES_DAILY_FULL: 'RECIPES_DAILY_FULL',
  /** The account or the address sent more requests in a minute than it may (D-RATELIMIT). */
  REQUESTS_TOO_FAST: 'REQUESTS_TOO_FAST',
  /** The body of the request is not what the contract of its endpoint describes. */
  REQUEST_BODY_INVALID: 'REQUEST_BODY_INVALID',
  /** The query of the request is not what the contract of its endpoint describes. */
  REQUEST_QUERY_INVALID: 'REQUEST_QUERY_INVALID',
  /**
   * The route asks for a sign-in of 5 minutes ago at most, and the token says that the person typed
   * the password longer ago: deleting the account (D-DELETERECENT, D-DELETEAPI).
   */
  SIGN_IN_NOT_RECENT: 'SIGN_IN_NOT_RECENT',
  /**
   * This instance was already running the two sign-ups it takes at once, so that a slow Identity
   * Platform cannot take every connection of the pool (ADR-0011). Nothing was touched: later can work.
   */
  SIGNUP_BUSY: 'SIGNUP_BUSY',
  /**
   * The sign-up could not commit after it created the user in Identity Platform, and deleted that
   * user again (ADR-0011): nothing was kept.
   */
  SIGNUP_NOT_COMMITTED: 'SIGNUP_NOT_COMMITTED',
  /**
   * The sign-up could not commit after it created the user in Identity Platform, and could not delete
   * that user either. The user cannot sign in to anything, because it has no account here, but it
   * holds its email until someone deletes it in the console (ADR-0011).
   */
  SIGNUP_USER_ORPHANED: 'SIGNUP_USER_ORPHANED',
  /** The time zone is not an IANA zone that the API knows (D-TZ). */
  TIME_ZONE_INVALID: 'TIME_ZONE_INVALID',
} as const;

export const CODES: SelfNamed<typeof codes> = Object.freeze(codes);
