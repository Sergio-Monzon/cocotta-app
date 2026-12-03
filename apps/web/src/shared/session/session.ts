// The session of the page (ADR-0011): who is signed in, as the Firebase SDK says, and whether the
// API has refused that session, which is the signal of c15. The screens read it through
// `useSession`, and the API client asks it for the person whose ID token signs each request.
//
// The SDK keeps the session in IndexedDB, and this file only follows it, with the `onIdTokenChanged`
// method of the `Auth` that `shared/identity` loads. The ID token itself is never kept here: the API
// client asks the `User` of the SDK for it before each request, and puts it only in a header.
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

/** What the session reads of the `User` of the SDK. */
export interface IdentityUser extends SignedInUser {
  readonly emailVerified: boolean;
}

/**
 * What the session needs of the `Auth` of the SDK: to hear of each sign-in, sign-out and new ID
 * token, starting with the session that the SDK finds in IndexedDB. It returns how to stop.
 */
export interface FollowedIdentity {
  readonly onIdTokenChanged: (next: (user: IdentityUser | null) => void) => () => void;
}

/** What the API client needs of the session (`shared/api/session-middleware.ts`). */
export interface ApiSession {
  /** The person whose ID token signs the next request, or `undefined` while no one is signed in. */
  readonly signedInUser: () => SignedInUser | undefined;
  /** The API answered 401 to a request that `user` signed: their session ended, if it is still on. */
  readonly expire: (user: SignedInUser) => void;
}

export interface Session extends ApiSession {
  /** The state now: the same object until it changes, as `useSyncExternalStore` needs. */
  readonly state: () => SessionState;
  /** Calls `listener` after each change of the state, until the returned function is called. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Loads the SDK and follows the session, until the returned function is called. */
  readonly follow: () => () => void;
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
  loadIdentity: () => Promise<FollowedIdentity>,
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
    expire(person) {
      if (person !== user || state.status !== 'signed-in') return;
      show({ ...state, expired: true });
    },
  };
}
