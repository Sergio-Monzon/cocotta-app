// What a failure of the Firebase SDK means for the page, as a `CodedError` of ours (ADR-0011). Only
// its `auth/…` code is read: a `FirebaseError` may carry the email of the person in its text and in
// `customData`, so the failure itself never goes further than this function, not even as a cause.
//
// The codes are those of `@firebase/auth` 1.13.11 (`SERVER_ERROR_MAP` and `AuthErrorCode`, read on
// 3/12/2026 and again on 4/12/2026), which turns each error of the REST API of Identity Platform into
// one of them.
import { CodedError } from '../errors/coded-error';
import { CODES } from '../errors/codes';

/**
 * Every way in which Identity Platform refuses an email and a password. With the protection against
 * email enumeration, on by default since 15/9/2023, they all arrive as `INVALID_LOGIN_CREDENTIALS`,
 * which the SDK gives as `auth/invalid-credential`. Without it, the wrong password, the email without
 * an account and the disabled account arrive apart, and an empty field too: on c1 all of them are
 * the same neutral error (G2 § 15, c2; AUTH-2). `MISSING_EMAIL` has no entry in `SERVER_ERROR_MAP`,
 * so the SDK names it after the code of the server, as `auth/missing-email`.
 */
const CREDENTIALS_REJECTED: ReadonlySet<string> = new Set([
  'auth/invalid-credential',
  'auth/wrong-password',
  'auth/user-not-found',
  'auth/user-disabled',
  'auth/invalid-email',
  'auth/missing-email',
  'auth/missing-password',
]);

/** The code that a failure carries, or nothing if it carries none. */
function authCode(failure: unknown): string | undefined {
  if (typeof failure !== 'object' || failure === null || !('code' in failure)) return undefined;
  return typeof failure.code === 'string' ? failure.code : undefined;
}

/** Our error for a failure of `signInWithEmailAndPassword`, read from its `auth/…` code alone. */
export function signInFailure(failure: unknown): CodedError {
  const code = authCode(failure);
  if (code !== undefined && CREDENTIALS_REJECTED.has(code)) {
    return new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED);
  }
  // TOO_MANY_ATTEMPTS_TRY_LATER, Identity Platform's own throttle (D-BRUTE).
  if (code === 'auth/too-many-requests') return new CodedError(CODES.IDENTITY_SIGN_IN_THROTTLED);
  // A fetch that failed, or the 30 s that the SDK waits for an answer.
  if (code === 'auth/network-request-failed') return new CodedError(CODES.IDENTITY_NETWORK_FAILED);
  return new CodedError(CODES.IDENTITY_SIGN_IN_FAILED);
}

/**
 * The session ended elsewhere: `USER_DISABLED`, and `TOKEN_EXPIRED` and `USER_NOT_FOUND`, which the
 * SDK names `auth/user-token-expired`. Reading the person or taking a new token signs out on its own
 * then (`_logoutIfInvalidated`), so the guard of the routes takes the person to c1.
 */
const SESSION_ENDED: ReadonlySet<string> = new Set([
  'auth/user-disabled',
  'auth/user-token-expired',
]);

/**
 * Our error for a failure of the SDK on c7 (G2 § 15): sending the verification email again, or
 * reading the person again with a new ID token. Read from its `auth/…` code alone.
 */
export function verificationFailure(failure: unknown): CodedError {
  const code = authCode(failure);
  // TOO_MANY_ATTEMPTS_TRY_LATER: Identity Platform stops sending emails to an address for a while.
  if (code === 'auth/too-many-requests') {
    return new CodedError(CODES.IDENTITY_VERIFICATION_THROTTLED);
  }
  if (code === 'auth/network-request-failed') return new CodedError(CODES.IDENTITY_NETWORK_FAILED);
  if (code !== undefined && SESSION_ENDED.has(code)) {
    return new CodedError(CODES.IDENTITY_SESSION_ENDED);
  }
  return new CodedError(CODES.IDENTITY_VERIFICATION_FAILED);
}
