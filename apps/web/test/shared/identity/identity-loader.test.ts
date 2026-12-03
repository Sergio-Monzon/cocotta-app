import type { FirebaseApp } from 'firebase/app';
import type { Auth, Persistence, User, UserCredential } from 'firebase/auth';
import { describe, expect, it, vi } from 'vitest';

import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { IdentityConfig } from '../../../src/shared/identity/identity-config';
import {
  createIdentityLoader,
  importIdentitySdk,
  type IdentitySdk,
} from '../../../src/shared/identity/identity-loader';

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

const EMAIL = 'demo@example.com';
const PASSWORD = 'tomate azul lunes cuchara';

/** A stand-in for the SDK, so that no test downloads it or talks to Google. */
function fakeSdk() {
  // Only their identity matters: the loader passes them on and never looks inside.
  const app = { name: 'the app' } as unknown as FirebaseApp;
  const persistence = { type: 'LOCAL' } as unknown as Persistence;
  const user = { uid: 'the user', emailVerified: true } as unknown as User;
  const unsubscribe = vi.fn();
  const auth = {
    name: 'the auth',
    onIdTokenChanged: vi.fn(() => unsubscribe),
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
  };
  const importSdk = vi.fn(() => Promise.resolve<IdentitySdk>(sdk));
  return { sdk, app, auth, user, unsubscribe, persistence, importSdk };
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

    createIdentityLoader(CONFIG, importSdk);

    expect(importSdk).not.toHaveBeenCalled();
  });

  it('loads the SDK through the importer it receives, and gives back the identity of its Auth', async () => {
    const { auth, unsubscribe, importSdk } = fakeSdk();
    const next = vi.fn();

    const identity = await createIdentityLoader(CONFIG, importSdk)();
    const stop = identity.onIdTokenChanged(next);

    expect(importSdk).toHaveBeenCalledOnce();
    expect(auth.onIdTokenChanged).toHaveBeenCalledExactlyOnceWith(next);
    expect(stop).toBe(unsubscribe);
  });

  it('starts the app with the public settings of the build, and nothing else', async () => {
    const { sdk, importSdk } = fakeSdk();

    await createIdentityLoader(CONFIG, importSdk)();

    expect(sdk.initializeApp).toHaveBeenCalledOnce();
    expect(sdk.initializeApp.mock.calls[0]).toStrictEqual([
      { apiKey: 'web-key-for-the-tests', projectId: 'cocotta-test' },
    ]);
  });

  it('keeps the session in IndexedDB, without the resolver of popups and redirects', async () => {
    const { sdk, app, persistence, importSdk } = fakeSdk();

    await createIdentityLoader(CONFIG, importSdk)();

    expect(sdk.initializeAuth).toHaveBeenCalledOnce();
    expect(sdk.initializeAuth.mock.calls[0]).toStrictEqual([app, { persistence }]);
  });

  it('connects to the emulator that the build names, right after Auth starts, with no banner', async () => {
    const { sdk, auth, importSdk } = fakeSdk();

    await createIdentityLoader(EMULATOR, importSdk)();

    expect(sdk.connectAuthEmulator).toHaveBeenCalledExactlyOnceWith(auth, 'http://127.0.0.1:9099', {
      disableWarnings: true,
    });
    expect(sdk.connectAuthEmulator).toHaveBeenCalledAfter(sdk.initializeAuth);
  });

  it('never connects to an emulator when the build names none', async () => {
    const { sdk, importSdk } = fakeSdk();

    await createIdentityLoader(CONFIG, importSdk)();

    expect(sdk.connectAuthEmulator).not.toHaveBeenCalled();
  });

  it('loads and starts the SDK once, also for the calls that arrive while it loads', async () => {
    const { sdk, importSdk } = fakeSdk();
    const load = createIdentityLoader(CONFIG, importSdk);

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
    const load = createIdentityLoader(CONFIG, importSdk);

    await expect(load()).rejects.toBeInstanceOf(CodedError);
    await expect(load()).resolves.toBeDefined();
    expect(importSdk).toHaveBeenCalledTimes(2);
  });

  it('turns a failure to download the SDK into IDENTITY_SDK_UNAVAILABLE, without its cause', async () => {
    const { importSdk } = fakeSdk();
    importSdk.mockRejectedValueOnce(firebaseFailure());

    const failure = await failureOf(createIdentityLoader(CONFIG, importSdk));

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

    const failure = await failureOf(createIdentityLoader(CONFIG, importSdk));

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

    await expect(failureOf(createIdentityLoader(EMULATOR, importSdk))).resolves.toMatchObject({
      code: CODES.IDENTITY_SDK_START_FAILED,
    });
  });
});

// G2 § 15, c1: the screen signs in with the email and the password, through the function of the SDK
// that the build keeps by its name, and signs out on this device (D-AUTHEXTRA).
describe('the identity that the loader gives', () => {
  it('signs in with the email and the password, on its Auth, and gives the person', async () => {
    const { sdk, auth, user, importSdk } = fakeSdk();
    const identity = await createIdentityLoader(CONFIG, importSdk)();

    await expect(identity.signIn(EMAIL, PASSWORD)).resolves.toBe(user);

    expect(sdk.signInWithEmailAndPassword).toHaveBeenCalledExactlyOnceWith(auth, EMAIL, PASSWORD);
  });

  // AUTH-2: the screen shows one neutral error, whatever the SDK said, and only its code may leave.
  it('turns a refused sign-in into its code, with neither the email nor the password', async () => {
    const { sdk, importSdk } = fakeSdk();
    sdk.signInWithEmailAndPassword.mockRejectedValueOnce(firebaseFailure('auth/user-disabled'));
    const identity = await createIdentityLoader(CONFIG, importSdk)();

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
    const identity = await createIdentityLoader(CONFIG, importSdk)();

    await expect(failureOf(() => identity.signIn(EMAIL, PASSWORD))).resolves.toMatchObject({
      code: CODES.IDENTITY_SIGN_IN_THROTTLED,
    });
  });

  it('signs out on its Auth', async () => {
    const { auth, importSdk } = fakeSdk();
    const identity = await createIdentityLoader(CONFIG, importSdk)();

    await identity.signOut();

    expect(auth.signOut).toHaveBeenCalledOnce();
  });

  it('turns a failure to sign out into IDENTITY_SIGN_OUT_FAILED, without its cause', async () => {
    const { auth, importSdk } = fakeSdk();
    auth.signOut.mockRejectedValueOnce(firebaseFailure('auth/internal-error'));
    const identity = await createIdentityLoader(CONFIG, importSdk)();

    const failure = await failureOf(() => identity.signOut());

    expect(failure).toBeInstanceOf(CodedError);
    expect(failure).toMatchObject({ code: CODES.IDENTITY_SIGN_OUT_FAILED });
    expect(failure).not.toHaveProperty('cause');
    expect(everythingIn(failure)).not.toContain(EMAIL);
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
      'connectAuthEmulator',
      'indexedDBLocalPersistence',
      'initializeApp',
      'initializeAuth',
      'signInWithEmailAndPassword',
    ]);
    expect(sdk.initializeApp).toBe(app.initializeApp);
    expect(sdk.initializeAuth).toBe(auth.initializeAuth);
    expect(sdk.indexedDBLocalPersistence).toBe(auth.indexedDBLocalPersistence);
    expect(sdk.connectAuthEmulator).toBe(auth.connectAuthEmulator);
    expect(sdk.signInWithEmailAndPassword).toBe(auth.signInWithEmailAndPassword);
  });
});
