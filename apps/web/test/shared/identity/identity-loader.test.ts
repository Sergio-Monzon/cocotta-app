import type { FirebaseApp } from 'firebase/app';
import type { Auth, Persistence } from 'firebase/auth';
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

/** A stand-in for the SDK, so that no test downloads it or talks to Google. */
function fakeSdk() {
  // Only their identity matters: the loader passes them on and never looks inside.
  const app = { name: 'the app' } as unknown as FirebaseApp;
  const auth = { name: 'the auth' } as unknown as Auth;
  const persistence = { type: 'LOCAL' } as unknown as Persistence;
  const sdk = {
    initializeApp: vi.fn<IdentitySdk['initializeApp']>(() => app),
    initializeAuth: vi.fn<IdentitySdk['initializeAuth']>(() => auth),
    indexedDBLocalPersistence: persistence,
    connectAuthEmulator: vi.fn<IdentitySdk['connectAuthEmulator']>(),
  };
  const importSdk = vi.fn(() => Promise.resolve<IdentitySdk>(sdk));
  return { sdk, app, auth, persistence, importSdk };
}

/** What a rejected load gives, or fails the test if it resolves. */
async function failureOf(load: () => Promise<Auth>): Promise<unknown> {
  try {
    await load();
  } catch (error) {
    return error;
  }
  throw new Error('The load was expected to fail.');
}

/**
 * A failure as Firebase builds one: its text and its `customData` may carry the email of the
 * person (`FirebaseError`), which must never reach Sentry.
 */
function firebaseFailure(): Error {
  return Object.assign(new Error('Firebase: Error (auth/invalid-api-key) for demo@example.com.'), {
    code: 'auth/invalid-api-key',
    customData: { email: 'demo@example.com' },
  });
}

describe('createIdentityLoader', () => {
  it('loads nothing until something asks for the session', () => {
    const { importSdk } = fakeSdk();

    createIdentityLoader(CONFIG, importSdk);

    expect(importSdk).not.toHaveBeenCalled();
  });

  it('loads the SDK through the importer it receives, and gives back its Auth', async () => {
    const { auth, importSdk } = fakeSdk();

    await expect(createIdentityLoader(CONFIG, importSdk)()).resolves.toBe(auth);
    expect(importSdk).toHaveBeenCalledOnce();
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
    const { sdk, auth, importSdk } = fakeSdk();
    const load = createIdentityLoader(CONFIG, importSdk);

    const [first, second] = await Promise.all([load(), load()]);
    const later = await load();

    expect([first, second, later]).toEqual([auth, auth, auth]);
    expect(importSdk).toHaveBeenCalledOnce();
    expect(sdk.initializeApp).toHaveBeenCalledOnce();
    expect(sdk.initializeAuth).toHaveBeenCalledOnce();
  });

  it('tries again on the next call after a failure, as after a lost connection', async () => {
    const { auth, importSdk } = fakeSdk();
    importSdk.mockRejectedValueOnce(new Error('Failed to fetch dynamically imported module'));
    const load = createIdentityLoader(CONFIG, importSdk);

    await expect(load()).rejects.toBeInstanceOf(CodedError);
    await expect(load()).resolves.toBe(auth);
    expect(importSdk).toHaveBeenCalledTimes(2);
  });

  it('turns a failure to download the SDK into IDENTITY_SDK_UNAVAILABLE, without its cause', async () => {
    const { importSdk } = fakeSdk();
    importSdk.mockRejectedValueOnce(firebaseFailure());

    const failure = await failureOf(createIdentityLoader(CONFIG, importSdk));

    expect(failure).toBeInstanceOf(CodedError);
    expect(failure).toMatchObject({ code: CODES.IDENTITY_SDK_UNAVAILABLE });
    expect(failure).not.toHaveProperty('cause');
    expect(JSON.stringify(failure, Object.getOwnPropertyNames(failure))).not.toContain(
      'demo@example.com',
    );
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
    expect(JSON.stringify(failure, Object.getOwnPropertyNames(failure))).not.toContain(
      'demo@example.com',
    );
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
    ]);
    expect(sdk.initializeApp).toBe(app.initializeApp);
    expect(sdk.initializeAuth).toBe(auth.initializeAuth);
    expect(sdk.indexedDBLocalPersistence).toBe(auth.indexedDBLocalPersistence);
    expect(sdk.connectAuthEmulator).toBe(auth.connectAuthEmulator);
  });
});
