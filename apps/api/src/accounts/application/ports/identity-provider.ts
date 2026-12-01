// The identity provider, as the use cases see it (ADR-0003): today Google Identity Platform, through
// the Firebase Admin SDK, and the emulator of Firebase Auth in Compose and the tests. Nothing here
// names Firebase, so that the provider can change without touching a use case.
//
// The API sends no email: Identity Platform sends the verification email when the web asks for it,
// and the API only reads, from the token, whether the person followed its link (ADR-0011).
//
// Each operation fails with a `CodedError`, whose code says what happened and nothing else, never
// the token, the email or the password: `IDENTITY_TOKEN_INVALID`, `IDENTITY_TOKEN_EXPIRED` and
// `IDENTITY_TOKEN_REVOKED` for a token; `IDENTITY_EMAIL_EXISTS`, `IDENTITY_UID_EXISTS` and
// `IDENTITY_USER_NOT_FOUND` for a user; and, for any operation, `IDENTITY_PROVIDER_UNAVAILABLE` when
// the provider does not answer and `IDENTITY_PROVIDER_FAILED` for anything else that it refuses.

/** Identifies the port before NestJS, which cannot see an interface at run time (ADR-0004). */
export const IDENTITY_PROVIDER = Symbol('IDENTITY_PROVIDER');

/** Who sent an ID token that the provider accepted. */
export interface VerifiedIdentity {
  /** The id of the account, the same here and in the provider (ADR-0011). */
  uid: string;
  /** Only `true` once the person followed the link of the verification email (D-PASSWORD). */
  emailVerified: boolean;
  /**
   * When the person last typed their password: `auth_time`, in whole seconds. Deleting the account
   * asks for a recent one (ADR-0011).
   */
  signedInAt: Date;
}

export interface VerifyIdTokenOptions {
  /**
   * Also asks the provider whether the session was revoked, or its user disabled or deleted. It
   * costs a request each time, so only deleting the account and changing the alias ask for it,
   * because neither can be undone (ADR-0011).
   */
  checkRevoked?: boolean;
}

/** A user for the provider, as the sign-up creates it, with the uid of its account. */
export interface NewIdentityUser {
  uid: string;
  email: string;
  /** Passed on to the provider, and never kept, logged or reported (D-SIGNUPPASS). */
  password: string;
}

export interface IdentityProvider {
  verifyIdToken(idToken: string, options?: VerifyIdTokenOptions): Promise<VerifiedIdentity>;
  /**
   * Creates the user, with its email not verified yet, and returns its uid. `IDENTITY_UID_EXISTS`
   * if a user already has that uid, as after a resend of a request whose answer was lost.
   */
  createUser(user: NewIdentityUser): Promise<string>;
  /** Deletes the user, which also ends every session of it. */
  deleteUser(uid: string): Promise<void>;
  /** Ends every session of the user: none can get a new token, though its last one lasts an hour. */
  revokeRefreshTokens(uid: string): Promise<void>;
}
