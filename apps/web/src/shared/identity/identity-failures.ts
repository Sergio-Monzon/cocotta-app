// What a failure of the Firebase SDK means for the page, as a `CodedError` of ours (ADR-0011). Only
// its `auth/…` code is read: a `FirebaseError` may carry the email of the person in its text and in
// `customData`, so the failure itself never goes further than this function, not even as a cause.
//
// The codes are those of `@firebase/auth` 1.13.11 (`SERVER_ERROR_MAP` and `AuthErrorCode`, read on
// 3/12/2026, 4/12/2026 and 6/12/2026), which turns each error of the REST API of Identity Platform
// into one of them. A code of the server that the map lacks becomes `auth/` and the code in
// lowercase with dashes (`_performFetchWithErrorHandling`), as `auth/weak-password`.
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
 * The session ended elsewhere while c14 checked the password again: those of `SESSION_ENDED`, and a
 * user that no longer exists, which `_reauthenticate` gives as `auth/user-mismatch` (`@firebase/auth`
 * 1.13.11, read on 8/12/2026). With the protection against email enumeration on, a deleted user may
 * arrive as `auth/invalid-credential` instead, as a wrong password.
 */
const REAUTHENTICATION_SESSION_ENDED: ReadonlySet<string> = new Set([
  ...SESSION_ENDED,
  'auth/user-mismatch',
]);

/**
 * Our error for a failure of `reauthenticateWithCredential` (c14), read from its `auth/…` code alone
 * and as at sign-in, so that a wrong password, the throttle and the network stay apart. The person is
 * signed in, so a session that ended elsewhere is its own case, and any other failure has its own
 * code.
 */
export function reauthenticationFailure(failure: unknown): CodedError {
  const code = authCode(failure);
  if (code !== undefined && REAUTHENTICATION_SESSION_ENDED.has(code)) {
    return new CodedError(CODES.IDENTITY_SESSION_ENDED);
  }
  const signIn = signInFailure(failure);
  return signIn.code === CODES.IDENTITY_SIGN_IN_FAILED
    ? new CodedError(CODES.IDENTITY_REAUTHENTICATION_FAILED)
    : signIn;
}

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

/**
 * What Identity Platform answers to a request for the link of an address without an account, or of
 * a disabled one, when the protection against email enumeration is off: EMAIL_NOT_FOUND, which the
 * SDK gives as `auth/user-not-found`, and USER_DISABLED. With it on, as by default since 15/9/2023,
 * it answers as if it sent the link, and sends nothing (ADR-0011, D-BRUTE).
 */
const RESET_EMAIL_AS_SENT: ReadonlySet<string> = new Set([
  'auth/user-not-found',
  'auth/user-disabled',
]);

/**
 * Whether a failure to ask for the link to reset the password is, for the page, a link sent: c8 says
 * the same to any address that is well formed, with an account or without one (G2 § 15, AUTH-2).
 */
export function resetEmailAsSent(failure: unknown): boolean {
  const code = authCode(failure);
  return code !== undefined && RESET_EMAIL_AS_SENT.has(code);
}

/** Our error for a failure to ask for the link to reset the password (c8), from its code alone. */
export function resetEmailFailure(failure: unknown): CodedError {
  const code = authCode(failure);
  // INVALID_EMAIL, and MISSING_EMAIL, which the SDK names after the code of the server.
  if (code === 'auth/invalid-email' || code === 'auth/missing-email') {
    return new CodedError(CODES.IDENTITY_EMAIL_REJECTED);
  }
  // RESET_PASSWORD_EXCEED_LIMIT and TOO_MANY_ATTEMPTS_TRY_LATER.
  if (code === 'auth/too-many-requests') return new CodedError(CODES.IDENTITY_RESET_THROTTLED);
  if (code === 'auth/network-request-failed') return new CodedError(CODES.IDENTITY_NETWORK_FAILED);
  return new CodedError(CODES.IDENTITY_RESET_EMAIL_FAILED);
}

/**
 * A link that no longer serves: EXPIRED_OOB_CODE and INVALID_OOB_CODE, a code that expired, was used
 * or never was one; and an account disabled or deleted since the link was sent, which the server
 * says as USER_DISABLED, EMAIL_NOT_FOUND or USER_NOT_FOUND (`auth/user-token-expired`).
 */
const ACTION_CODE_REJECTED: ReadonlySet<string> = new Set([
  'auth/expired-action-code',
  'auth/invalid-action-code',
  'auth/user-disabled',
  'auth/user-not-found',
  'auth/user-token-expired',
]);

/**
 * A new password that Identity Platform refuses: WEAK_PASSWORD, which the SDK names after the code
 * of the server, and its password policy in the mode that enforces it (D-PASSWORD15).
 */
const PASSWORD_REJECTED: ReadonlySet<string> = new Set([
  'auth/weak-password',
  'auth/password-does-not-meet-requirements',
]);

/**
 * Our error for a failure to check the code of a link to reset the password, or to set the new
 * password with it (c9), from its code alone. The error of the SDK may carry the email of the
 * account, and its request the code and the password: none of them goes further.
 */
export function passwordResetFailure(failure: unknown): CodedError {
  const code = authCode(failure);
  if (code !== undefined && ACTION_CODE_REJECTED.has(code)) {
    return new CodedError(CODES.IDENTITY_ACTION_CODE_REJECTED);
  }
  if (code !== undefined && PASSWORD_REJECTED.has(code)) {
    return new CodedError(CODES.IDENTITY_PASSWORD_REJECTED);
  }
  if (code === 'auth/too-many-requests') return new CodedError(CODES.IDENTITY_RESET_THROTTLED);
  if (code === 'auth/network-request-failed') return new CodedError(CODES.IDENTITY_NETWORK_FAILED);
  return new CodedError(CODES.IDENTITY_PASSWORD_RESET_FAILED);
}

/**
 * Our error for a failure to apply the code of a link to verify the email (c9), from its code alone:
 * `applyActionCode` sends it to `accounts:update`, whose errors are those of the password reset. The
 * error of the SDK may carry the email of the account, and its request the code: neither goes
 * further. Identity Platform documents no throttle here, so one is a failure like any other.
 */
export function verificationCodeFailure(failure: unknown): CodedError {
  const code = authCode(failure);
  if (code !== undefined && ACTION_CODE_REJECTED.has(code)) {
    return new CodedError(CODES.IDENTITY_ACTION_CODE_REJECTED);
  }
  if (code === 'auth/network-request-failed') return new CodedError(CODES.IDENTITY_NETWORK_FAILED);
  return new CodedError(CODES.IDENTITY_VERIFICATION_CODE_FAILED);
}
