import { describe, expect, it } from 'vitest';

import { CODES } from '../../../src/shared/errors/codes';
import {
  passwordResetFailure,
  reauthenticationFailure,
  resetEmailAsSent,
  resetEmailFailure,
  signInFailure,
  verificationCodeFailure,
  verificationFailure,
} from '../../../src/shared/identity/identity-failures';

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
    // UNAUTHORIZED_DOMAIN: the domain of the way back is missing in `authorizedDomains` (D-EMAILPAGE).
    firebaseFailure('auth/unauthorized-continue-uri'),
    new Error('Something else'),
    undefined,
  ])('gives anything else the code of a failed verification (%#)', (failure) => {
    expect(verificationFailureCode(failure)).toBe(CODES.IDENTITY_VERIFICATION_FAILED);
  });
});

// G2 § 15, c8, and AUTH-2: «Enviar el enlace» gives the same neutral confirmation to any address
// that is well formed, with an account or without one. With the protection against email
// enumeration on, as by default, Identity Platform answers as if it sent the link; without it,
// EMAIL_NOT_FOUND arrives as `auth/user-not-found` (`SERVER_ERROR_MAP`, read on 6/12/2026).
describe('resetEmailAsSent', () => {
  it.each(['auth/user-not-found', 'auth/user-disabled'])(
    'reads %s as a link sent, so that no answer says whether the address has an account',
    (code) => {
      expect(resetEmailAsSent(firebaseFailure(code))).toBe(true);
    },
  );

  it.each([
    firebaseFailure('auth/too-many-requests'),
    firebaseFailure('auth/network-request-failed'),
    firebaseFailure('auth/invalid-email'),
    firebaseFailure('auth/unauthorized-continue-uri'),
    new Error('Something else'),
    'auth/user-not-found',
    undefined,
  ])('reads anything else as a failure (%#)', (failure) => {
    expect(resetEmailAsSent(failure)).toBe(false);
  });
});

describe('resetEmailFailure', () => {
  /** The code of the error that c8 gets for `failure`, which never keeps it as its cause. */
  function resetEmailFailureCode(failure: unknown): string {
    const error = resetEmailFailure(failure);
    expect(error).not.toHaveProperty('cause');
    return error.code;
  }

  // INVALID_EMAIL, and MISSING_EMAIL, which the SDK names after the code of the server: the web
  // checks the shape first, so only an address that Identity Platform reads otherwise gets here.
  it.each(['auth/invalid-email', 'auth/missing-email'])(
    'tells a refused address apart, from %s',
    (code) => {
      expect(resetEmailFailureCode(firebaseFailure(code))).toBe(CODES.IDENTITY_EMAIL_REJECTED);
    },
  );

  // RESET_PASSWORD_EXCEED_LIMIT and TOO_MANY_ATTEMPTS_TRY_LATER, both `auth/too-many-requests`.
  it('tells the throttle of the links apart', () => {
    expect(resetEmailFailureCode(firebaseFailure('auth/too-many-requests'))).toBe(
      CODES.IDENTITY_RESET_THROTTLED,
    );
  });

  it('tells a request that never reached Google apart', () => {
    expect(resetEmailFailureCode(firebaseFailure('auth/network-request-failed'))).toBe(
      CODES.IDENTITY_NETWORK_FAILED,
    );
  });

  it.each([
    firebaseFailure('auth/internal-error'),
    firebaseFailure('auth/invalid-api-key'),
    firebaseFailure('auth/operation-not-allowed'),
    // UNAUTHORIZED_DOMAIN: for any address, so c8 never takes it for a link sent (D-EMAILPAGE).
    firebaseFailure('auth/unauthorized-continue-uri'),
    new Error('Something else'),
    undefined,
  ])('gives anything else the code of a failed request for the link (%#)', (failure) => {
    expect(resetEmailFailureCode(failure)).toBe(CODES.IDENTITY_RESET_EMAIL_FAILED);
  });
});

// G2 § 15, c9: the code of the link is checked, and then used to set the new password. A link that
// no longer serves shows the error state of c9, whatever the reason; a password that the policy of
// Identity Platform refuses goes in its field.
describe('passwordResetFailure', () => {
  /** The code of the error that c9 gets for `failure`, which never keeps it as its cause. */
  function passwordResetFailureCode(failure: unknown): string {
    const error = passwordResetFailure(failure);
    expect(error).not.toHaveProperty('cause');
    return error.code;
  }

  // EXPIRED_OOB_CODE and INVALID_OOB_CODE, a code used or never issued; and an account that was
  // disabled or deleted since the link was sent, which the server says as USER_DISABLED, or as
  // EMAIL_NOT_FOUND or USER_NOT_FOUND.
  it.each([
    'auth/expired-action-code',
    'auth/invalid-action-code',
    'auth/user-disabled',
    'auth/user-not-found',
    'auth/user-token-expired',
  ])('gives a link that no longer serves one code, from %s', (code) => {
    expect(passwordResetFailureCode(firebaseFailure(code))).toBe(
      CODES.IDENTITY_ACTION_CODE_REJECTED,
    );
  });

  // WEAK_PASSWORD, which the SDK names after the code of the server, and the password policy of
  // Identity Platform in the mode that enforces it (D-PASSWORD15).
  it.each(['auth/weak-password', 'auth/password-does-not-meet-requirements'])(
    'tells a password that the policy refuses apart, from %s',
    (code) => {
      expect(passwordResetFailureCode(firebaseFailure(code))).toBe(
        CODES.IDENTITY_PASSWORD_REJECTED,
      );
    },
  );

  it('tells the throttle apart', () => {
    expect(passwordResetFailureCode(firebaseFailure('auth/too-many-requests'))).toBe(
      CODES.IDENTITY_RESET_THROTTLED,
    );
  });

  it('tells a request that never reached Google apart', () => {
    expect(passwordResetFailureCode(firebaseFailure('auth/network-request-failed'))).toBe(
      CODES.IDENTITY_NETWORK_FAILED,
    );
  });

  it.each([
    firebaseFailure('auth/internal-error'),
    firebaseFailure('auth/invalid-api-key'),
    firebaseFailure('auth/invalid-credential'),
    new Error('Something else'),
    undefined,
  ])('gives anything else the code of a failed reset (%#)', (failure) => {
    expect(passwordResetFailureCode(failure)).toBe(CODES.IDENTITY_PASSWORD_RESET_FAILED);
  });
});

// G2 § 15, c9: the code of a link to verify the email is applied once, with `applyActionCode`
// (`accounts:update`, read in `@firebase/auth` 1.13.11 on 6/12/2026). A link that no longer serves
// shows the error state of c9, whatever the reason, as for the password; anything but the network
// is a bug, reported with its code.
describe('verificationCodeFailure', () => {
  /** The code of the error that c9 gets for `failure`, which never keeps it as its cause. */
  function verificationCodeFailureCode(failure: unknown): string {
    const error = verificationCodeFailure(failure);
    expect(error).not.toHaveProperty('cause');
    return error.code;
  }

  // EXPIRED_OOB_CODE and INVALID_OOB_CODE, a code used, expired or never issued; and an account that
  // was disabled or deleted since the link was sent: USER_DISABLED, EMAIL_NOT_FOUND or USER_NOT_FOUND.
  it.each([
    'auth/expired-action-code',
    'auth/invalid-action-code',
    'auth/user-disabled',
    'auth/user-not-found',
    'auth/user-token-expired',
  ])('gives a link that no longer serves one code, from %s', (code) => {
    expect(verificationCodeFailureCode(firebaseFailure(code))).toBe(
      CODES.IDENTITY_ACTION_CODE_REJECTED,
    );
  });

  it('tells a request that never reached Google apart', () => {
    expect(verificationCodeFailureCode(firebaseFailure('auth/network-request-failed'))).toBe(
      CODES.IDENTITY_NETWORK_FAILED,
    );
  });

  // Identity Platform documents no throttle for applying a code, so one would be a surprise too.
  it.each([
    firebaseFailure('auth/too-many-requests'),
    firebaseFailure('auth/internal-error'),
    firebaseFailure('auth/invalid-api-key'),
    new Error('Something else'),
    undefined,
  ])('gives anything else the code of a failed verification link (%#)', (failure) => {
    expect(verificationCodeFailureCode(failure)).toBe(CODES.IDENTITY_VERIFICATION_CODE_FAILED);
  });
});

// G2 § 15, c14: before deleting the account, the person writes the password again, and the SDK
// checks it with `reauthenticateWithCredential` (ADR-0011, «Borrar la cuenta»). Its failures read as
// those of the sign-in, so a wrong password, the throttle and the network stay apart; the person is
// signed in, so a session that ended elsewhere is its own case.
describe('reauthenticationFailure', () => {
  /** The code of the error that c14 gets for `failure`, which never keeps it as its cause. */
  function reauthenticationFailureCode(failure: unknown): string {
    const error = reauthenticationFailure(failure);
    expect(error).not.toHaveProperty('cause');
    return error.code;
  }

  it.each(['auth/invalid-credential', 'auth/wrong-password', 'auth/missing-password'])(
    'tells a wrong password, as %s, apart',
    (code) => {
      expect(reauthenticationFailureCode(firebaseFailure(code))).toBe(
        CODES.IDENTITY_CREDENTIALS_REJECTED,
      );
    },
  );

  it('tells the throttle of Identity Platform apart', () => {
    expect(reauthenticationFailureCode(firebaseFailure('auth/too-many-requests'))).toBe(
      CODES.IDENTITY_SIGN_IN_THROTTLED,
    );
  });

  it('tells a request that never reached Google apart', () => {
    expect(reauthenticationFailureCode(firebaseFailure('auth/network-request-failed'))).toBe(
      CODES.IDENTITY_NETWORK_FAILED,
    );
  });

  // USER_DISABLED and TOKEN_EXPIRED make the SDK sign out on its own (`_logoutIfInvalidated`), and a
  // user that no longer exists arrives as `auth/user-mismatch` (`_reauthenticate`).
  it.each(['auth/user-disabled', 'auth/user-token-expired', 'auth/user-mismatch'])(
    'tells a session that ended elsewhere, as %s, apart',
    (code) => {
      expect(reauthenticationFailureCode(firebaseFailure(code))).toBe(CODES.IDENTITY_SESSION_ENDED);
    },
  );

  it.each([
    firebaseFailure('auth/operation-not-allowed'),
    firebaseFailure('auth/internal-error'),
    new Error('Something else'),
    undefined,
  ])('gives anything else the code of a failed reauthentication (%#)', (failure) => {
    expect(reauthenticationFailureCode(failure)).toBe(CODES.IDENTITY_REAUTHENTICATION_FAILED);
  });
});
