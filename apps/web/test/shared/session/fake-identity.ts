// Stand-ins for the Firebase SDK in the tests of the session and of the API client. The test
// decides who is signed in, and when, without loading the SDK or talking to Google.
import { vi } from 'vitest';

import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { IdentityUser, SessionIdentity } from '../../../src/shared/session/session';

/** An ID token that must never appear anywhere but in the `Authorization` header of a request. */
export const SENTINEL_TOKEN = 'sentinel-id-token-0f9e8d7c';

/** The email of the person of `fakeUser`, which c7 shows on screen and nothing writes elsewhere. */
export const FAKE_EMAIL = 'demo@example.com';

/** The uid of the person of `fakeUser`, unless a test gives another one. */
export const FAKE_UID = 'uid-demo-0001';

/**
 * A person signed in, as the `User` of the SDK has it: the uid, the email, whether it is verified,
 * and tokens. One object for the whole session, as the SDK keeps it: reading the person again
 * changes its `emailVerified` in place.
 */
export function fakeUser({
  emailVerified = true,
  tokens = [SENTINEL_TOKEN],
  uid = FAKE_UID,
}: { emailVerified?: boolean; tokens?: string[]; uid?: string } = {}) {
  let next = 0;
  return {
    uid,
    email: FAKE_EMAIL,
    emailVerified,
    // Each call gives the next token of the list, and the last one again once the list runs out.
    getIdToken: vi.fn(() => {
      const token = tokens[Math.min(next, tokens.length - 1)] ?? SENTINEL_TOKEN;
      next += 1;
      return Promise.resolve(token);
    }),
  } satisfies IdentityUser;
}

/**
 * The identity that the loader gives, over the `Auth` of the SDK: `emit` says who is signed in, as
 * the SDK does once it knows and after each change, and `unsubscribe` tells whether the session
 * stopped. `emit` takes whether the ID token is behind the person too, which it is not until a test
 * says so. `signIn` gives a verified person, and `signOut` signs out, until a test says otherwise;
 * neither tells the listener, as the SDK may do it after they resolve. `sendEmailVerification`
 * sends nothing, and `refreshUser` gives the person last emitted, as the SDK reads its `User`
 * again in place; with no one, it fails as the identity does. Of the password reset,
 * `sendPasswordResetEmail` and `confirmPasswordReset` resolve, and `checkPasswordResetCode` gives
 * `FAKE_EMAIL`, until a test says otherwise. `applyVerificationCode` resolves, and changes no one:
 * as with the SDK, only reading the person again tells the session. `reauthenticate` accepts any
 * password and gives the person last emitted, as `refreshUser`; a test that needs the new ID token of
 * the check makes the person's `getIdToken` give it.
 */
export function fakeIdentity() {
  let listener: ((user: IdentityUser | null, tokenIsStale: boolean) => void) | undefined;
  let current: IdentityUser | null = null;
  const unsubscribe = vi.fn(() => {
    listener = undefined;
  });
  const auth = {
    onIdTokenChanged: vi.fn<SessionIdentity['onIdTokenChanged']>((next) => {
      listener = next;
      return unsubscribe;
    }),
    signIn: vi.fn<SessionIdentity['signIn']>(() => Promise.resolve(fakeUser())),
    signOut: vi.fn<SessionIdentity['signOut']>(() => Promise.resolve()),
    sendEmailVerification: vi.fn<SessionIdentity['sendEmailVerification']>(() => Promise.resolve()),
    refreshUser: vi.fn<SessionIdentity['refreshUser']>(() =>
      current === null
        ? Promise.reject(new CodedError(CODES.IDENTITY_SESSION_ENDED))
        : Promise.resolve(current),
    ),
    sendPasswordResetEmail: vi.fn<SessionIdentity['sendPasswordResetEmail']>(() =>
      Promise.resolve(),
    ),
    checkPasswordResetCode: vi.fn<SessionIdentity['checkPasswordResetCode']>(() =>
      Promise.resolve(FAKE_EMAIL),
    ),
    confirmPasswordReset: vi.fn<SessionIdentity['confirmPasswordReset']>(() => Promise.resolve()),
    applyVerificationCode: vi.fn<SessionIdentity['applyVerificationCode']>(() => Promise.resolve()),
    reauthenticate: vi.fn<SessionIdentity['reauthenticate']>(() =>
      current === null
        ? Promise.reject(new CodedError(CODES.IDENTITY_SESSION_ENDED))
        : Promise.resolve(current),
    ),
  } satisfies SessionIdentity;
  return {
    auth,
    unsubscribe,
    /** Whether a session follows this identity now. */
    followed: () => listener !== undefined,
    emit(user: IdentityUser | null, tokenIsStale = false): void {
      current = user;
      listener?.(user, tokenIsStale);
    },
  };
}

/** A promise that the test settles when it wants, as an answer of Identity Platform on its way. */
export function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (failure: Error) => void = () => undefined;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

/** Lets every promise that is already settled run its callbacks, as the loader's, by waiting a task. */
export function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}
