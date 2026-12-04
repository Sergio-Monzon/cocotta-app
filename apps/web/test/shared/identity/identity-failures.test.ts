import { describe, expect, it } from 'vitest';

import { CODES } from '../../../src/shared/errors/codes';
import { signInFailure, verificationFailure } from '../../../src/shared/identity/identity-failures';

/** The code of the error that the page gets for `failure`, which never keeps it as its cause. */
function signInFailureCode(failure: unknown): string {
  const error = signInFailure(failure);
  expect(error).not.toHaveProperty('cause');
  return error.code;
}

/** A failure as `@firebase/auth` 1.13.11 builds one: a `FirebaseError` with its `auth/…` code. */
function firebaseFailure(code: string): Error {
  return Object.assign(new Error(`Firebase: Error (${code}).`), {
    code,
    customData: { appName: '[DEFAULT]', email: 'demo@example.com' },
  });
}

// G2 § 15, c2, and AUTH-2: a failed sign-in never says whether the email or the password was wrong,
// nor whether the account exists. Each code is the one that the SDK gives for what the REST API of
// Identity Platform answers (`SERVER_ERROR_MAP` of `@firebase/auth` 1.13.11, read on 3/12/2026).
describe('signInFailure', () => {
  it.each([
    // INVALID_LOGIN_CREDENTIALS, with the protection against email enumeration on, as by default.
    'auth/invalid-credential',
    // Without that protection: INVALID_PASSWORD, EMAIL_NOT_FOUND and USER_DISABLED.
    'auth/wrong-password',
    'auth/user-not-found',
    'auth/user-disabled',
    // INVALID_EMAIL, MISSING_EMAIL and MISSING_PASSWORD: an empty or malformed field, also neutral
    // on c1. MISSING_EMAIL has no entry in `SERVER_ERROR_MAP`, so the SDK names it after the code of
    // the server, in lowercase and with dashes (`_performFetchWithErrorHandling`).
    'auth/invalid-email',
    'auth/missing-email',
    'auth/missing-password',
  ])('gives the same code to %s, whatever field it is about', (code) => {
    expect(signInFailureCode(firebaseFailure(code))).toBe(CODES.IDENTITY_CREDENTIALS_REJECTED);
  });

  // TOO_MANY_ATTEMPTS_TRY_LATER: Identity Platform's own throttle (D-BRUTE).
  it('tells the throttle of Identity Platform apart', () => {
    expect(signInFailureCode(firebaseFailure('auth/too-many-requests'))).toBe(
      CODES.IDENTITY_SIGN_IN_THROTTLED,
    );
  });

  // A fetch that never got an answer, or the 30 s of the SDK without one.
  it('tells a request that never reached Google apart', () => {
    expect(signInFailureCode(firebaseFailure('auth/network-request-failed'))).toBe(
      CODES.IDENTITY_NETWORK_FAILED,
    );
  });

  // A project without the password provider, a wrong key or an error of the SDK: none of them is
  // about what the person wrote, so none of them may say that the password was wrong.
  it.each([
    firebaseFailure('auth/operation-not-allowed'),
    firebaseFailure('auth/invalid-api-key'),
    firebaseFailure('auth/internal-error'),
    firebaseFailure('auth/admin-restricted-operation'),
    new Error('Something else'),
    Object.assign(new Error('A code that is not text'), { code: 42 }),
    'auth/invalid-credential',
    undefined,
    null,
  ])('gives anything else the code of a failed sign-in (%#)', (failure) => {
    expect(signInFailureCode(failure)).toBe(CODES.IDENTITY_SIGN_IN_FAILED);
  });
});

// G2 § 15, c7: «Reenviar el correo» and «Ya lo verifiqué» send the verification email and read the
// person again. Each failure gets its code alone, as at sign-in: the error of the SDK may carry the
// email (`customData.email`).
describe('verificationFailure', () => {
  /** The code of the error that c7 gets for `failure`, which never keeps it as its cause. */
  function verificationFailureCode(failure: unknown): string {
    const error = verificationFailure(failure);
    expect(error).not.toHaveProperty('cause');
    return error.code;
  }

  // TOO_MANY_ATTEMPTS_TRY_LATER: Identity Platform stops sending emails to an address for a while,
  // which c7 says with `verificar.demasiados`.
  it('tells the throttle of the emails apart', () => {
    expect(verificationFailureCode(firebaseFailure('auth/too-many-requests'))).toBe(
      CODES.IDENTITY_VERIFICATION_THROTTLED,
    );
  });

  it('tells a request that never reached Google apart', () => {
    expect(verificationFailureCode(firebaseFailure('auth/network-request-failed'))).toBe(
      CODES.IDENTITY_NETWORK_FAILED,
    );
  });

  // USER_DISABLED, and TOKEN_EXPIRED and USER_NOT_FOUND, which the SDK names `auth/user-token-expired`:
  // the session ended elsewhere, and the SDK signs out on its own (`_logoutIfInvalidated`). No bug.
  it.each(['auth/user-disabled', 'auth/user-token-expired'])(
    'tells a session that ended elsewhere apart, from %s',
    (code) => {
      expect(verificationFailureCode(firebaseFailure(code))).toBe(CODES.IDENTITY_SESSION_ENDED);
    },
  );

  it.each([
    firebaseFailure('auth/internal-error'),
    firebaseFailure('auth/invalid-api-key'),
    firebaseFailure('auth/invalid-credential'),
    new Error('Something else'),
    undefined,
  ])('gives anything else the code of a failed verification (%#)', (failure) => {
    expect(verificationFailureCode(failure)).toBe(CODES.IDENTITY_VERIFICATION_FAILED);
  });
});
