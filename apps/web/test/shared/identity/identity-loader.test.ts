import type { FirebaseApp } from 'firebase/app';
import type { Auth, EmailAuthCredential, Persistence, User, UserCredential } from 'firebase/auth';
import { describe, expect, it, vi } from 'vitest';

import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { IdentityConfig } from '../../../src/shared/identity/identity-config';
import {
  createIdentityLoader,
  importIdentitySdk,
  type EmailReturn,
  type IdentitySdk,
} from '../../../src/shared/identity/identity-loader';
import { settle } from '../session/fake-identity';

// Public by design: a web key only names its Firebase project (ADR-0011). These are made up.
const CONFIG: IdentityConfig = {
  apiKey: 'web-key-for-the-tests',
  projectId: 'cocotta-test',
  emulatorHost: undefined,
};

const EMULATOR: IdentityConfig = {
  apiKey: 'emulator-accepts-any-key',
  projectId: 'demo-cocotta',
  emulatorHost: '127.0.0.1:9099',
};

/** Where the page of Google offers to go back to (D-EMAILPAGE). */
const RETURN: EmailReturn = {
  verifyUrl: 'https://cocotta.test/verify-email',
  resetUrl: 'https://cocotta.test/sign-in',
};

const EMAIL = 'demo@example.com';
const PASSWORD = 'tomate azul lunes cuchara';
/** The one-time code of a link of an email, which must never reach an error. */
const OOB_CODE = 'oob-code-sentinel-5a4b3c';

/** A stand-in for the SDK, so that no test downloads it or talks to Google. */
function fakeSdk() {
  // Only their identity matters: the loader passes them on and never looks inside.
  const app = { name: 'the app' } as unknown as FirebaseApp;
  const persistence = { type: 'LOCAL' } as unknown as Persistence;
  const credential = { providerId: 'password' };
  const reload = vi.fn(() => Promise.resolve());
  const getIdToken = vi.fn<(forceRefresh?: boolean) => Promise<string>>(() =>
    Promise.resolve('a new ID token'),
  );
  // What the ID token that the SDK keeps says, which reading the person again does not change.
  const getIdTokenResult = vi.fn(() => Promise.resolve({ claims: { email_verified: true } }));
  const user = {
    uid: 'the user',
    email: EMAIL,
    emailVerified: true,
    reload,
    getIdToken,
    getIdTokenResult,
  } as unknown as User;
  const unsubscribe = vi.fn();
  const auth = {
    name: 'the auth',
    currentUser: user as User | null,
    // As the SDK creates it: with no language, so nothing says in which one to write the emails.
    languageCode: null as string | null,
    onIdTokenChanged: vi.fn<(next: (person: User | null) => void) => () => void>(() => unsubscribe),
    signOut: vi.fn(() => Promise.resolve()),
  };
  const sdk = {
    initializeApp: vi.fn<IdentitySdk['initializeApp']>(() => app),
    initializeAuth: vi.fn<IdentitySdk['initializeAuth']>(() => auth as unknown as Auth),
    indexedDBLocalPersistence: persistence,
    connectAuthEmulator: vi.fn<IdentitySdk['connectAuthEmulator']>(),
    signInWithEmailAndPassword: vi.fn<IdentitySdk['signInWithEmailAndPassword']>(() =>
      Promise.resolve({ user } as UserCredential),
    ),
    sendEmailVerification: vi.fn<IdentitySdk['sendEmailVerification']>(() => Promise.resolve()),
    sendPasswordResetEmail: vi.fn<IdentitySdk['sendPasswordResetEmail']>(() => Promise.resolve()),
    verifyPasswordResetCode: vi.fn<IdentitySdk['verifyPasswordResetCode']>(() =>
      Promise.resolve(EMAIL),
    ),
    confirmPasswordReset: vi.fn<IdentitySdk['confirmPasswordReset']>(() => Promise.resolve()),
    applyActionCode: vi.fn<IdentitySdk['applyActionCode']>(() => Promise.resolve()),
    // Only the identity of the credential matters: the loader hands it to the SDK as it comes.
    EmailAuthProvider: {
      credential: vi.fn<IdentitySdk['EmailAuthProvider']['credential']>(
        () => credential as unknown as EmailAuthCredential,
      ),
    },
    reauthenticateWithCredential: vi.fn<IdentitySdk['reauthenticateWithCredential']>(() =>
      Promise.resolve({ user } as UserCredential),
    ),
  };
  const importSdk = vi.fn(() => Promise.resolve<IdentitySdk>(sdk));
  return {
    sdk,
    app,
    auth,
    user,
    credential,
    reload,
    getIdToken,
    getIdTokenResult,
    /** Tells the listener of the loader who is signed in, as the SDK does. */
    tell: (person: User | null): void => {
      auth.onIdTokenChanged.mock.calls.at(-1)?.[0](person);
    },
    unsubscribe,
    persistence,
    importSdk,
  };
}

/** What a rejected promise gives, or fails the test if it resolves. */
async function failureOf(act: () => Promise<unknown>): Promise<unknown> {
  try {
    await act();
  } catch (error) {
    return error;
  }
  throw new Error('The promise was expected to fail.');
}

/**
 * A failure as Firebase builds one: its text and its `customData` may carry the email of the
 * person (`FirebaseError`), which must never reach Sentry.
 */
function firebaseFailure(code = 'auth/invalid-api-key'): Error {
  return Object.assign(new Error(`Firebase: Error (${code}) for ${EMAIL}.`), {
    code,
    customData: { email: EMAIL, _tokenResponse: { email: EMAIL } },
  });
}

/** Everything that an error carries, as text, own properties and cause included. */
function everythingIn(error: unknown): string {
  return JSON.stringify(error, Object.getOwnPropertyNames(error));
}

describe('createIdentityLoader', () => {
  it('loads nothing until something asks for the session', () => {
    const { importSdk } = fakeSdk();

    createIdentityLoader(CONFIG, RETURN, importSdk);

    expect(importSdk).not.toHaveBeenCalled();
  });

  it('loads the SDK through the importer it receives, and gives back the identity of its Auth', async () => {
    const { auth, tell, unsubscribe, importSdk } = fakeSdk();
    const next = vi.fn();

    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();
    const stop = identity.onIdTokenChanged(next);

    expect(importSdk).toHaveBeenCalledOnce();
    expect(auth.onIdTokenChanged).toHaveBeenCalledOnce();
    tell(null);
    expect(next).toHaveBeenCalledExactlyOnceWith(null, false);
    expect(unsubscribe).not.toHaveBeenCalled();
    stop();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it('starts the app with the public settings of the build, and nothing else', async () => {
    const { sdk, importSdk } = fakeSdk();

    await createIdentityLoader(CONFIG, RETURN, importSdk)();

    expect(sdk.initializeApp).toHaveBeenCalledOnce();
    expect(sdk.initializeApp.mock.calls[0]).toStrictEqual([
      { apiKey: 'web-key-for-the-tests', projectId: 'cocotta-test' },
    ]);
  });

  it('keeps the session in IndexedDB, without the resolver of popups and redirects', async () => {
    const { sdk, app, persistence, importSdk } = fakeSdk();

    await createIdentityLoader(CONFIG, RETURN, importSdk)();

    expect(sdk.initializeAuth).toHaveBeenCalledOnce();
    expect(sdk.initializeAuth.mock.calls[0]).toStrictEqual([app, { persistence }]);
  });

  // The SDK sends it with each request (`X-Firebase-Locale`), also with the ones that send an email.
  it('asks Identity Platform for its emails in Spanish, the language of the interface', async () => {
    const { auth, importSdk } = fakeSdk();

    await createIdentityLoader(CONFIG, RETURN, importSdk)();

    expect(auth.languageCode).toBe('es');
  });

  it('connects to the emulator that the build names, right after Auth starts, with no banner', async () => {
    const { sdk, auth, importSdk } = fakeSdk();

    await createIdentityLoader(EMULATOR, RETURN, importSdk)();

    expect(sdk.connectAuthEmulator).toHaveBeenCalledExactlyOnceWith(auth, 'http://127.0.0.1:9099', {
      disableWarnings: true,
    });
    expect(sdk.connectAuthEmulator).toHaveBeenCalledAfter(sdk.initializeAuth);
  });

  it('never connects to an emulator when the build names none', async () => {
    const { sdk, importSdk } = fakeSdk();

    await createIdentityLoader(CONFIG, RETURN, importSdk)();

    expect(sdk.connectAuthEmulator).not.toHaveBeenCalled();
  });

  it('loads and starts the SDK once, also for the calls that arrive while it loads', async () => {
    const { sdk, importSdk } = fakeSdk();
    const load = createIdentityLoader(CONFIG, RETURN, importSdk);

    const [first, second] = await Promise.all([load(), load()]);
    const later = await load();

    expect(second).toBe(first);
    expect(later).toBe(first);
    expect(importSdk).toHaveBeenCalledOnce();
    expect(sdk.initializeApp).toHaveBeenCalledOnce();
    expect(sdk.initializeAuth).toHaveBeenCalledOnce();
  });

  it('tries again on the next call after a failure, as after a lost connection', async () => {
    const { importSdk } = fakeSdk();
    importSdk.mockRejectedValueOnce(new Error('Failed to fetch dynamically imported module'));
    const load = createIdentityLoader(CONFIG, RETURN, importSdk);

    await expect(load()).rejects.toBeInstanceOf(CodedError);
    await expect(load()).resolves.toBeDefined();
    expect(importSdk).toHaveBeenCalledTimes(2);
  });

  it('turns a failure to download the SDK into IDENTITY_SDK_UNAVAILABLE, without its cause', async () => {
    const { importSdk } = fakeSdk();
    importSdk.mockRejectedValueOnce(firebaseFailure());

    const failure = await failureOf(createIdentityLoader(CONFIG, RETURN, importSdk));

    expect(failure).toBeInstanceOf(CodedError);
    expect(failure).toMatchObject({ code: CODES.IDENTITY_SDK_UNAVAILABLE });
    expect(failure).not.toHaveProperty('cause');
    expect(everythingIn(failure)).not.toContain(EMAIL);
  });

  it('turns a failure of the SDK to start into IDENTITY_SDK_START_FAILED, without its cause', async () => {
    const { sdk, importSdk } = fakeSdk();
    sdk.initializeAuth.mockImplementationOnce(() => {
      throw firebaseFailure();
    });

    const failure = await failureOf(createIdentityLoader(CONFIG, RETURN, importSdk));

    expect(failure).toBeInstanceOf(CodedError);
    expect(failure).toMatchObject({ code: CODES.IDENTITY_SDK_START_FAILED });
    expect(failure).not.toHaveProperty('cause');
    expect(everythingIn(failure)).not.toContain(EMAIL);
  });

  it('turns a failure to reach the emulator into IDENTITY_SDK_START_FAILED too', async () => {
    const { sdk, importSdk } = fakeSdk();
    sdk.connectAuthEmulator.mockImplementationOnce(() => {
      throw firebaseFailure();
    });

    await expect(
      failureOf(createIdentityLoader(EMULATOR, RETURN, importSdk)),
    ).resolves.toMatchObject({
      code: CODES.IDENTITY_SDK_START_FAILED,
    });
  });
});

// G2 § 15, c1: the screen signs in with the email and the password, through the function of the SDK
// that the build keeps by its name, and signs out on this device (D-AUTHEXTRA).
describe('the identity that the loader gives', () => {
  it('signs in with the email and the password, on its Auth, and gives the person', async () => {
    const { sdk, auth, user, importSdk } = fakeSdk();
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await expect(identity.signIn(EMAIL, PASSWORD)).resolves.toBe(user);

    expect(sdk.signInWithEmailAndPassword).toHaveBeenCalledExactlyOnceWith(auth, EMAIL, PASSWORD);
  });

  // AUTH-2: the screen shows one neutral error, whatever the SDK said, and only its code may leave.
  it('turns a refused sign-in into its code, with neither the email nor the password', async () => {
    const { sdk, importSdk } = fakeSdk();
    sdk.signInWithEmailAndPassword.mockRejectedValueOnce(firebaseFailure('auth/user-disabled'));
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    const failure = await failureOf(() => identity.signIn(EMAIL, PASSWORD));

    expect(failure).toBeInstanceOf(CodedError);
    expect(failure).toMatchObject({ code: CODES.IDENTITY_CREDENTIALS_REJECTED });
    expect(failure).not.toHaveProperty('cause');
    expect(everythingIn(failure)).not.toContain(EMAIL);
    expect(everythingIn(failure)).not.toContain(PASSWORD);
  });

  it('gives the throttle of Identity Platform its own code (D-BRUTE)', async () => {
    const { sdk, importSdk } = fakeSdk();
    sdk.signInWithEmailAndPassword.mockRejectedValueOnce(firebaseFailure('auth/too-many-requests'));
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await expect(failureOf(() => identity.signIn(EMAIL, PASSWORD))).resolves.toMatchObject({
      code: CODES.IDENTITY_SIGN_IN_THROTTLED,
    });
  });

  it('signs out on its Auth', async () => {
    const { auth, importSdk } = fakeSdk();
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await identity.signOut();

    expect(auth.signOut).toHaveBeenCalledOnce();
  });

  it('turns a failure to sign out into IDENTITY_SIGN_OUT_FAILED, without its cause', async () => {
    const { auth, importSdk } = fakeSdk();
    auth.signOut.mockRejectedValueOnce(firebaseFailure('auth/internal-error'));
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    const failure = await failureOf(() => identity.signOut());

    expect(failure).toBeInstanceOf(CodedError);
    expect(failure).toMatchObject({ code: CODES.IDENTITY_SIGN_OUT_FAILED });
    expect(failure).not.toHaveProperty('cause');
    expect(everythingIn(failure)).not.toContain(EMAIL);
  });
});

// The API reads `email_verified` from the ID token, and the SDK may read the person as verified while
// it still keeps a token that says otherwise (ADR-0011): the listener hears of both.
// `identity-sdk.test.ts` proves that the SDK does it.
describe('whether the ID token agrees with the person, through the identity', () => {
  async function listening() {
    const fake = fakeSdk();
    const identity = await createIdentityLoader(CONFIG, RETURN, fake.importSdk)();
    const next = vi.fn();
    const stop = identity.onIdTokenChanged(next);
    return { ...fake, next, stop };
  }

  it('says that the token is behind when only the person is verified', async () => {
    const { user, getIdToken, getIdTokenResult, next, tell } = await listening();
    getIdTokenResult.mockResolvedValueOnce({ claims: { email_verified: false } });

    tell(user);
    await settle();

    expect(next).toHaveBeenCalledExactlyOnceWith(user, true);
    // It only reads the token that the SDK keeps: the session decides when to ask for another.
    expect(getIdToken).not.toHaveBeenCalled();
  });

  it('says that the token agrees when it says that the email is verified too', async () => {
    const { user, next, tell } = await listening();

    tell(user);
    await settle();

    expect(next).toHaveBeenCalledExactlyOnceWith(user, false);
  });

  it('does not read the token of a person whose email is not verified', async () => {
    const { user, getIdTokenResult, next, tell } = await listening();
    Object.assign(user, { emailVerified: false });

    tell(user);

    expect(next).toHaveBeenCalledExactlyOnceWith(user, false);
    expect(getIdTokenResult).not.toHaveBeenCalled();
  });

  // The kept token expired and there is no connection: the next one will be new, so it cannot be
  // behind, and a verified person without connection must not land on c7.
  it('takes the person as they are when the token cannot be read', async () => {
    const { user, getIdTokenResult, next, tell } = await listening();
    getIdTokenResult.mockRejectedValueOnce(firebaseFailure('auth/network-request-failed'));

    tell(user);
    await settle();

    expect(next).toHaveBeenCalledExactlyOnceWith(user, false);
  });

  it('drops a reading that a later change left behind, and any after it stops listening', async () => {
    const { user, next, stop, tell } = await listening();

    tell(user);
    tell(null);
    await settle();
    expect(next).toHaveBeenCalledExactlyOnceWith(null, false);

    tell(user);
    stop();
    await settle();
    expect(next).toHaveBeenCalledOnce();
  });
});

// G2 § 15, c7: «Reenviar el correo» sends the verification email again, through the function of the
// SDK that the build keeps by its name, and «Ya lo verifiqué» reads the person again and takes a new
// ID token, so that the page and the API see whether the email is verified now (ADR-0011).
describe('the verification of the email, through the identity', () => {
  it('sends the verification email to the person signed in, with the way back to c7', async () => {
    const { sdk, user, importSdk } = fakeSdk();
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await identity.sendEmailVerification();

    expect(sdk.sendEmailVerification).toHaveBeenCalledExactlyOnceWith(user, {
      url: RETURN.verifyUrl,
    });
  });

  it('turns the throttle of the emails into its code, with no email in it', async () => {
    const { sdk, importSdk } = fakeSdk();
    sdk.sendEmailVerification.mockRejectedValueOnce(firebaseFailure('auth/too-many-requests'));
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    const failure = await failureOf(() => identity.sendEmailVerification());

    expect(failure).toBeInstanceOf(CodedError);
    expect(failure).toMatchObject({ code: CODES.IDENTITY_VERIFICATION_THROTTLED });
    expect(failure).not.toHaveProperty('cause');
    expect(everythingIn(failure)).not.toContain(EMAIL);
  });

  // The SDK reads the account again (`reload`), and only then asks for a new ID token
  // (`getIdToken(true)`), so that the token says at least what the reading said. Both are methods of
  // the `User`, always in the build, as `signOut` of the `Auth`.
  it('reads the person again and then takes a new ID token, and gives the person', async () => {
    const { user, reload, getIdToken, importSdk } = fakeSdk();
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await expect(identity.refreshUser()).resolves.toBe(user);

    expect(reload).toHaveBeenCalledOnce();
    expect(getIdToken).toHaveBeenCalledExactlyOnceWith(true);
    expect(getIdToken).toHaveBeenCalledAfter(reload);
  });

  it('turns a failure to read the person again into its code, with no email in it', async () => {
    const { reload, importSdk } = fakeSdk();
    reload.mockRejectedValueOnce(firebaseFailure('auth/network-request-failed'));
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    const failure = await failureOf(() => identity.refreshUser());

    expect(failure).toMatchObject({ code: CODES.IDENTITY_NETWORK_FAILED });
    expect(failure).not.toHaveProperty('cause');
    expect(everythingIn(failure)).not.toContain(EMAIL);
  });

  it('turns a failure to take the new ID token into its code too', async () => {
    const { getIdToken, importSdk } = fakeSdk();
    getIdToken.mockRejectedValueOnce(firebaseFailure('auth/user-token-expired'));
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await expect(failureOf(() => identity.refreshUser())).resolves.toMatchObject({
      code: CODES.IDENTITY_SESSION_ENDED,
    });
  });

  // The session ended on this device, or in another tab, while c7 was open.
  it('fails with IDENTITY_SESSION_ENDED when no one is signed in', async () => {
    const { sdk, auth, importSdk } = fakeSdk();
    auth.currentUser = null;
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await expect(failureOf(() => identity.sendEmailVerification())).resolves.toMatchObject({
      code: CODES.IDENTITY_SESSION_ENDED,
    });
    await expect(failureOf(() => identity.refreshUser())).resolves.toMatchObject({
      code: CODES.IDENTITY_SESSION_ENDED,
    });
    expect(sdk.sendEmailVerification).not.toHaveBeenCalled();
  });
});

// G2 § 15, c8 and c9 (D-AUTHEXTRA): the link to reset the password and the new password, through
// the functions of the SDK that the build keeps by their names. None of them needs a session.
describe('the password reset, through the identity', () => {
  it('asks Identity Platform to email the link to the address written, with the way back to c1', async () => {
    const { sdk, auth, importSdk } = fakeSdk();
    auth.currentUser = null;
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await identity.sendPasswordResetEmail(EMAIL);

    expect(sdk.sendPasswordResetEmail).toHaveBeenCalledExactlyOnceWith(auth, EMAIL, {
      url: RETURN.resetUrl,
    });
  });

  // AUTH-2: without the protection against email enumeration, an address without an account
  // arrives as a failure. The page must say the same as for one with an account.
  it.each(['auth/user-not-found', 'auth/user-disabled'])(
    'resolves as if it sent the link when the SDK says %s',
    async (code) => {
      const { sdk, importSdk } = fakeSdk();
      sdk.sendPasswordResetEmail.mockRejectedValueOnce(firebaseFailure(code));
      const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

      await expect(identity.sendPasswordResetEmail(EMAIL)).resolves.toBeUndefined();
    },
  );

  it('turns a failure to send the link into its code, with no email in it', async () => {
    const { sdk, importSdk } = fakeSdk();
    sdk.sendPasswordResetEmail.mockRejectedValueOnce(firebaseFailure('auth/too-many-requests'));
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    const failure = await failureOf(() => identity.sendPasswordResetEmail(EMAIL));

    expect(failure).toBeInstanceOf(CodedError);
    expect(failure).toMatchObject({ code: CODES.IDENTITY_RESET_THROTTLED });
    expect(failure).not.toHaveProperty('cause');
    expect(everythingIn(failure)).not.toContain(EMAIL);
  });

  it('checks the code of a link, without using it, and gives the email of its account', async () => {
    const { sdk, auth, importSdk } = fakeSdk();
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await expect(identity.checkPasswordResetCode(OOB_CODE)).resolves.toBe(EMAIL);

    expect(sdk.verifyPasswordResetCode).toHaveBeenCalledExactlyOnceWith(auth, OOB_CODE);
    expect(sdk.confirmPasswordReset).not.toHaveBeenCalled();
  });

  it('turns a code that no longer serves into its code, with neither the email nor the code', async () => {
    const { sdk, importSdk } = fakeSdk();
    sdk.verifyPasswordResetCode.mockRejectedValueOnce(
      Object.assign(firebaseFailure('auth/expired-action-code'), { oobCode: OOB_CODE }),
    );
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    const failure = await failureOf(() => identity.checkPasswordResetCode(OOB_CODE));

    expect(failure).toMatchObject({ code: CODES.IDENTITY_ACTION_CODE_REJECTED });
    expect(failure).not.toHaveProperty('cause');
    expect(everythingIn(failure)).not.toContain(EMAIL);
    expect(everythingIn(failure)).not.toContain(OOB_CODE);
  });

  it('sets the new password with the code of the link, on its Auth', async () => {
    const { sdk, auth, importSdk } = fakeSdk();
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await identity.confirmPasswordReset(OOB_CODE, PASSWORD);

    expect(sdk.confirmPasswordReset).toHaveBeenCalledExactlyOnceWith(auth, OOB_CODE, PASSWORD);
  });

  it('turns a refused password into its code, with neither the code nor the password', async () => {
    const { sdk, importSdk } = fakeSdk();
    sdk.confirmPasswordReset.mockRejectedValueOnce(
      Object.assign(firebaseFailure('auth/weak-password'), {
        customData: { oobCode: OOB_CODE, newPassword: PASSWORD },
      }),
    );
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    const failure = await failureOf(() => identity.confirmPasswordReset(OOB_CODE, PASSWORD));

    expect(failure).toMatchObject({ code: CODES.IDENTITY_PASSWORD_REJECTED });
    expect(failure).not.toHaveProperty('cause');
    expect(everythingIn(failure)).not.toContain(OOB_CODE);
    expect(everythingIn(failure)).not.toContain(PASSWORD);
  });
});

// G2 § 15, c9: the link of the verification email, through the function of the SDK that the build
// keeps by its name. It needs no session: the link may open where no one is signed in.
describe('the link to verify the email, through the identity', () => {
  it('applies the code of the link on its Auth, with no one signed in', async () => {
    const { sdk, auth, importSdk } = fakeSdk();
    auth.currentUser = null;
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await identity.applyVerificationCode(OOB_CODE);

    expect(sdk.applyActionCode).toHaveBeenCalledExactlyOnceWith(auth, OOB_CODE);
  });

  it('turns a code that no longer serves into its code, with neither the email nor the code', async () => {
    const { sdk, importSdk } = fakeSdk();
    sdk.applyActionCode.mockRejectedValueOnce(
      Object.assign(firebaseFailure('auth/invalid-action-code'), {
        customData: { oobCode: OOB_CODE, email: EMAIL },
      }),
    );
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    const failure = await failureOf(() => identity.applyVerificationCode(OOB_CODE));

    expect(failure).toBeInstanceOf(CodedError);
    expect(failure).toMatchObject({ code: CODES.IDENTITY_ACTION_CODE_REJECTED });
    expect(failure).not.toHaveProperty('cause');
    expect(everythingIn(failure)).not.toContain(EMAIL);
    expect(everythingIn(failure)).not.toContain(OOB_CODE);
  });

  it('turns any other failure into the code of a failed verification link', async () => {
    const { sdk, importSdk } = fakeSdk();
    sdk.applyActionCode.mockRejectedValueOnce(firebaseFailure('auth/internal-error'));
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await expect(failureOf(() => identity.applyVerificationCode(OOB_CODE))).resolves.toMatchObject({
      code: CODES.IDENTITY_VERIFICATION_CODE_FAILED,
    });
  });
});

// G2 § 15, c14: before deleting the account, the SDK checks the password of the person signed in
// again (ADR-0011, «Borrar la cuenta»), with the two parts of the SDK that the build keeps by their
// names. The `User` keeps the new ID token of that check, which `getIdToken()` gives from then on.
describe('the reauthentication, through the identity', () => {
  it('checks the email of the person signed in with the password written, and gives the person', async () => {
    const { sdk, user, credential, importSdk } = fakeSdk();
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await expect(identity.reauthenticate(PASSWORD)).resolves.toBe(user);

    expect(sdk.EmailAuthProvider.credential).toHaveBeenCalledExactlyOnceWith(EMAIL, PASSWORD);
    expect(sdk.reauthenticateWithCredential).toHaveBeenCalledExactlyOnceWith(user, credential);
  });

  it('turns a wrong password into its code, with neither the email nor the password', async () => {
    const { sdk, importSdk } = fakeSdk();
    sdk.reauthenticateWithCredential.mockRejectedValueOnce(
      Object.assign(firebaseFailure('auth/invalid-credential'), { password: PASSWORD }),
    );
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    const failure = await failureOf(() => identity.reauthenticate(PASSWORD));

    expect(failure).toBeInstanceOf(CodedError);
    expect(failure).toMatchObject({ code: CODES.IDENTITY_CREDENTIALS_REJECTED });
    expect(failure).not.toHaveProperty('cause');
    expect(everythingIn(failure)).not.toContain(EMAIL);
    expect(everythingIn(failure)).not.toContain(PASSWORD);
  });

  it('gives the throttle and the network their own codes', async () => {
    const { sdk, importSdk } = fakeSdk();
    sdk.reauthenticateWithCredential
      .mockRejectedValueOnce(firebaseFailure('auth/too-many-requests'))
      .mockRejectedValueOnce(firebaseFailure('auth/network-request-failed'));
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await expect(failureOf(() => identity.reauthenticate(PASSWORD))).resolves.toMatchObject({
      code: CODES.IDENTITY_SIGN_IN_THROTTLED,
    });
    await expect(failureOf(() => identity.reauthenticate(PASSWORD))).resolves.toMatchObject({
      code: CODES.IDENTITY_NETWORK_FAILED,
    });
  });

  it('fails with IDENTITY_SESSION_ENDED, and checks nothing, when no one is signed in', async () => {
    const { sdk, auth, importSdk } = fakeSdk();
    auth.currentUser = null;
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    await expect(failureOf(() => identity.reauthenticate(PASSWORD))).resolves.toMatchObject({
      code: CODES.IDENTITY_SESSION_ENDED,
    });
    expect(sdk.reauthenticateWithCredential).not.toHaveBeenCalled();
  });

  // Every account of Cocotta signs in with an email and a password, so a person without an email
  // would be a bug: there is nothing to check the password against.
  it('fails with IDENTITY_REAUTHENTICATION_FAILED, and checks nothing, for a person without an email', async () => {
    const { sdk, user, importSdk } = fakeSdk();
    Object.assign(user, { email: null });
    const identity = await createIdentityLoader(CONFIG, RETURN, importSdk)();

    const failure = await failureOf(() => identity.reauthenticate(PASSWORD));

    expect(failure).toMatchObject({ code: CODES.IDENTITY_REAUTHENTICATION_FAILED });
    expect(everythingIn(failure)).not.toContain(PASSWORD);
    expect(sdk.reauthenticateWithCredential).not.toHaveBeenCalled();
  });
});

// The only `import()` of Firebase in the web (ADR-0011). It runs here for real, from the installed
// package, without calling anything that would talk to Google. Vitest loads the Node build of the
// SDK, whose IndexedDB persistence is a stand-in, so the test compares what the importer hands over
// with what the package exports, not with what a browser would get.
describe('importIdentitySdk', () => {
  it('gives the loader the parts of the SDK that it calls, as the package exports them', async () => {
    const [auth, app] = await Promise.all([import('firebase/auth'), import('firebase/app')]);

    const sdk = await importIdentitySdk();

    expect(Object.keys(sdk).sort()).toEqual([
      'EmailAuthProvider',
      'applyActionCode',
      'confirmPasswordReset',
      'connectAuthEmulator',
      'indexedDBLocalPersistence',
      'initializeApp',
      'initializeAuth',
      'reauthenticateWithCredential',
      'sendEmailVerification',
      'sendPasswordResetEmail',
      'signInWithEmailAndPassword',
      'verifyPasswordResetCode',
    ]);
    expect(sdk.initializeApp).toBe(app.initializeApp);
    expect(sdk.initializeAuth).toBe(auth.initializeAuth);
    expect(sdk.indexedDBLocalPersistence).toBe(auth.indexedDBLocalPersistence);
    expect(sdk.connectAuthEmulator).toBe(auth.connectAuthEmulator);
    expect(sdk.signInWithEmailAndPassword).toBe(auth.signInWithEmailAndPassword);
    expect(sdk.sendEmailVerification).toBe(auth.sendEmailVerification);
    expect(sdk.sendPasswordResetEmail).toBe(auth.sendPasswordResetEmail);
    expect(sdk.verifyPasswordResetCode).toBe(auth.verifyPasswordResetCode);
    expect(sdk.confirmPasswordReset).toBe(auth.confirmPasswordReset);
    expect(sdk.applyActionCode).toBe(auth.applyActionCode);
    expect(sdk.EmailAuthProvider).toBe(auth.EmailAuthProvider);
    expect(sdk.reauthenticateWithCredential).toBe(auth.reauthenticateWithCredential);
  });
});
