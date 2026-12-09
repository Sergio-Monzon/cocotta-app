// The session of the page (ADR-0011): who is signed in, as the Firebase SDK says, and whether the
// API has refused that session, which is the signal of c15. The screens read it through
// `useSession`, and the API client asks it for the person whose ID token signs each request.
//
// The SDK keeps the session in IndexedDB, and this file follows it, with the `onIdTokenChanged` of
// the identity that `shared/identity` loads, and signs in and out through that identity (c1). The
// ID token itself is never kept here: the API client asks the `User` of the SDK for it before each
// request, and puts it only in a header. Nor is the password: it goes straight to the SDK.
import { CodedError } from '../errors/coded-error';
import { CODES } from '../errors/codes';
import type { ReportHandledError } from '../observability/report-errors';

/**
 * What the page knows of the session. `unknown` lasts until the SDK has answered, after the first
 * paint. `expired` means that the API refused the session of the person still signed in (c15).
 */
export type SessionState =
  | { readonly status: 'unknown' }
  | { readonly status: 'signed-out' }
  | { readonly status: 'signed-in'; readonly emailVerified: boolean; readonly expired: boolean };

export type SessionStatus = SessionState['status'];

/**
 * The person signed in, as the API client sees them: someone who can give the ID token of a
 * request. The `User` of the SDK takes `forceRefresh` too; this type leaves it out, so that the
 * client cannot force a new token, which costs a request to Google each time.
 */
export interface SignedInUser {
  readonly getIdToken: () => Promise<string>;
}

/**
 * What the session reads of the `User` of the SDK. The email is only shown on c7, never kept in the
 * state of the page, written or reported. The uid only marks, on this device, the account that the
 * choices of ACC-1 have still to reach (D-ACCSYNCFAIL); it is never reported either.
 */
export interface IdentityUser extends SignedInUser {
  readonly uid: string;
  readonly email: string | null;
  readonly emailVerified: boolean;
}

/**
 * What the session needs of the `Auth` of the SDK: to hear of each sign-in, sign-out and new ID
 * token, starting with the session that the SDK finds in IndexedDB. It returns how to stop.
 */
export interface FollowedIdentity {
  readonly onIdTokenChanged: (next: (user: IdentityUser | null) => void) => () => void;
}

/**
 * What the session needs of the identity that `shared/identity` loads: to follow the person, and to
 * sign them in and out. Each failure is already a `CodedError`, without the error of the SDK.
 */
export interface SessionIdentity extends FollowedIdentity {
  readonly signIn: (email: string, password: string) => Promise<IdentityUser>;
  readonly signOut: () => Promise<void>;
  readonly sendEmailVerification: () => Promise<void>;
  /** Reads the person again, with a new ID token, and gives the same `User`, read in place. */
  readonly refreshUser: () => Promise<IdentityUser>;
  readonly sendPasswordResetEmail: (email: string) => Promise<void>;
  readonly checkPasswordResetCode: (code: string) => Promise<string>;
  readonly confirmPasswordReset: (code: string, password: string) => Promise<void>;
  readonly applyVerificationCode: (code: string) => Promise<void>;
  /** Checks the password again, and gives the same `User`, with the new ID token of the check. */
  readonly reauthenticate: (password: string) => Promise<IdentityUser>;
}

/** What the API client needs of the session (`shared/api/session-middleware.ts`). */
export interface ApiSession {
  /** The person whose ID token signs the next request, or `undefined` while no one is signed in. */
  readonly signedInUser: () => SignedInUser | undefined;
  /** The API answered 401 to a request that `user` signed: their session ended, if it is still on. */
  readonly expire: (user: SignedInUser) => void;
}

/**
 * What a screen does with the session: sign in (c1), sign out on this device (D-AUTHEXTRA), verify
 * the email (c7 and c9), reset the password (c8 and c9), and check the password again before
 * deleting the account (c14).
 */
export interface SessionActions {
  /**
   * Signs in with an email and a password. Once it resolves, the page and the API client have the
   * person, even before the SDK tells its listener. Rejects with the `CodedError` of the identity,
   * and reports nothing: the screen decides what is a bug.
   */
  readonly signIn: (email: string, password: string) => Promise<{ emailVerified: boolean }>;
  /** Signs out on this device. Once it resolves, the page is signed out. */
  readonly signOut: () => Promise<void>;
  /**
   * Asks Identity Platform to send the person signed in another email to verify their address.
   * Rejects with the `CodedError` of the identity, and reports nothing.
   */
  readonly sendEmailVerification: () => Promise<void>;
  /**
   * Reads the person signed in again, with a new ID token (`getIdToken(true)`, which the API client
   * cannot ask for), so that the page and the API see whether the email is verified now. Once it
   * resolves, the state of the page has it. Rejects with the `CodedError` of the identity.
   */
  readonly refreshEmailVerification: () => Promise<{ emailVerified: boolean }>;
  /**
   * The email of the person signed in, which c7 shows on screen and nothing writes anywhere else; an
   * empty text while no one is.
   */
  readonly email: () => string;
  /**
   * Asks Identity Platform to email a link to reset the password of `email` (c8). Resolves the same
   * whether the address has an account or not (AUTH-2). Needs no one signed in, and changes no
   * state. Rejects with the `CodedError` of the identity, and reports nothing.
   */
  readonly sendPasswordResetEmail: (email: string) => Promise<void>;
  /**
   * Checks the code of a link to reset the password, without using it, and gives the email of its
   * account (c9), which the page uses only to check the new password (D-PASSWORDWORDS). Rejects as
   * `sendPasswordResetEmail` does.
   */
  readonly checkPasswordResetCode: (code: string) => Promise<string>;
  /**
   * Sets the new password with the code of the link, which it uses up (c9). The password goes
   * straight to the SDK, never kept or written. Rejects as `sendPasswordResetEmail` does.
   */
  readonly confirmPasswordReset: (code: string, password: string) => Promise<void>;
  /**
   * Applies the code of a link to verify the email, which it uses up (c9). Needs no one signed in,
   * and changes no state: the token of the person signed in still says what it said, until the screen
   * asks for a new one with `refreshEmailVerification`. Rejects with the `CodedError` of the
   * identity, and reports nothing.
   */
  readonly applyVerificationCode: (code: string) => Promise<void>;
  /**
   * Checks the password of the person signed in again (c14, D-DELETE). Once it resolves, the same
   * person is signed in, and the next request of the API client carries the new ID token of the
   * check, whose sign-in is recent (D-DELETERECENT). The password goes straight to the SDK, never
   * kept or written. A session that the API refused stays refused. Rejects with the `CodedError` of
   * the identity, or with `IDENTITY_SESSION_ENDED` if the person signed out meanwhile, and reports
   * nothing.
   */
  readonly reauthenticate: (password: string) => Promise<void>;
}

export interface Session extends ApiSession, SessionActions {
  /** The state now: the same object until it changes, as `useSyncExternalStore` needs. */
  readonly state: () => SessionState;
  /** Calls `listener` after each change of the state, until the returned function is called. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Loads the SDK and follows the session, until the returned function is called. */
  readonly follow: () => () => void;
  /** The uid of the account signed in, or `undefined` while no one is (D-ACCSYNCFAIL). */
  readonly accountId: () => string | undefined;
}

const UNKNOWN: SessionState = Object.freeze({ status: 'unknown' });
const SIGNED_OUT: SessionState = Object.freeze({ status: 'signed-out' });

function sameState(a: SessionState, b: SessionState): boolean {
  if (a.status !== 'signed-in' || b.status !== 'signed-in') return a.status === b.status;
  return a.emailVerified === b.emailVerified && a.expired === b.expired;
}

/**
 * The session of the page, which loads nothing until `follow`. `loadIdentity` is the loader of
 * `shared/identity`. If the SDK never arrives, as without network, the page goes on signed out and
 * reports nothing. If it arrives and fails to start, which is a bug, `reportError` gets its code.
 */
export function createSession(
  loadIdentity: () => Promise<SessionIdentity>,
  reportError?: ReportHandledError,
): Session {
  let state = UNKNOWN;
  /** The `User` of the SDK while someone is signed in. The same object for the whole session. */
  let user: IdentityUser | undefined;
  const listeners = new Set<() => void>();

  function show(next: SessionState): void {
    if (sameState(state, next)) return;
    state = next;
    for (const listener of listeners) listener();
  }

  function see(person: IdentityUser | null): void {
    if (person === null) {
      user = undefined;
      show(SIGNED_OUT);
      return;
    }
    // A new token of the same person keeps a session that the API refused: the SDK goes on renewing
    // tokens for an account that the API no longer accepts, such as one deleted here.
    const expired = person === user && state.status === 'signed-in' && state.expired;
    user = person;
    show({ status: 'signed-in', emailVerified: person.emailVerified, expired });
  }

  return {
    state: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    follow() {
      let following = true;
      let stop: (() => void) | undefined;
      loadIdentity().then(
        (identity) => {
          if (following) stop = identity.onIdTokenChanged(see);
        },
        (failure: unknown) => {
          // A follow that already stopped, as the first of the two that `StrictMode` runs, leaves the
          // failure to the one that follows now, so that it is reported once.
          if (!following) return;
          if (failure instanceof CodedError && failure.code === CODES.IDENTITY_SDK_START_FAILED) {
            reportError?.(failure);
          }
          show(SIGNED_OUT);
        },
      );
      return () => {
        following = false;
        stop?.();
      };
    },
    signedInUser: () => user,
    accountId: () => user?.uid,
    expire(person) {
      if (person !== user || state.status !== 'signed-in') return;
      show({ ...state, expired: true });
    },
    // The SDK tells its listener too, maybe later. The session sees the same `User` then, so the
    // state does not change twice: the SDK keeps one object for the whole session.
    async signIn(email, password) {
      const identity = await loadIdentity();
      const person = await identity.signIn(email, password);
      see(person);
      return { emailVerified: person.emailVerified };
    },
    async signOut() {
      const identity = await loadIdentity();
      await identity.signOut();
      see(null);
    },
    async sendEmailVerification() {
      const identity = await loadIdentity();
      await identity.sendEmailVerification();
    },
    // The SDK reads the same `User` again in place, and tells its listener: the session sees the same
    // person, so a session that the API refused stays refused. It gives back the `User` it started
    // with, even if the person signed out meanwhile, as with «Cerrar sesión» on c7: then the session
    // is over, and seeing that `User` again would sign the page back in.
    async refreshEmailVerification() {
      const identity = await loadIdentity();
      const person = await identity.refreshUser();
      if (person !== user) throw new CodedError(CODES.IDENTITY_SESSION_ENDED);
      see(person);
      return { emailVerified: person.emailVerified };
    },
    email: () => user?.email ?? '',
    // The password reset needs no one signed in, and leaves the state of the page as it is.
    async sendPasswordResetEmail(email) {
      const identity = await loadIdentity();
      await identity.sendPasswordResetEmail(email);
    },
    async checkPasswordResetCode(code) {
      const identity = await loadIdentity();
      return identity.checkPasswordResetCode(code);
    },
    async confirmPasswordReset(code, password) {
      const identity = await loadIdentity();
      await identity.confirmPasswordReset(code, password);
    },
    async applyVerificationCode(code) {
      const identity = await loadIdentity();
      await identity.applyVerificationCode(code);
    },
    // As `refreshEmailVerification`: the SDK checks the `User` it had when it started, and gives it
    // back even if the person signed out meanwhile, so the session only sees it if it is still theirs.
    async reauthenticate(password) {
      const identity = await loadIdentity();
      const person = await identity.reauthenticate(password);
      if (person !== user) throw new CodedError(CODES.IDENTITY_SESSION_ENDED);
      see(person);
    },
  };
}
