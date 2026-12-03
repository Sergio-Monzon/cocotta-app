// The Firebase web SDK, loaded only when the page needs the session (ADR-0011). It weighs about a
// third of the rest of the JavaScript, so it never goes in the entry chunk: this is the only file
// in the web that loads it, and only with `import()`. ESLint refuses `firebase` anywhere else, and
// a static import of it here too, which would pull it into the chunk of whoever imports this file.
// Types leave nothing in the JavaScript, so they may come from the SDK.
//
// Who uses it: `main.tsx` creates one loader with
// `createIdentityLoader(readIdentityConfig(import.meta.env))` and hands it to the session of the
// page (`shared/session/session.ts`, T10.5), which loads it after the first paint. The session
// follows the person with the `onIdTokenChanged` method of the `Auth` given here, and the API client
// asks the `User` of the SDK for the token of each request with its `getIdToken` method. Both are
// methods of objects that the SDK returns, which the build always keeps, so nothing new joins the
// `import()` for them. The screens of G2 § 15 that sign in and out (T10.6) need functions of the
// SDK: each one joins `IdentitySdk` and the `import()` below, by name, so that the build leaves the
// rest of the SDK out. Each failure of the SDK becomes a `CodedError` without its cause, as here: a
// `FirebaseError` may carry the email in `customData`.
import type { FirebaseApp, FirebaseOptions } from 'firebase/app';
import type { Auth, Dependencies, Persistence } from 'firebase/auth';

import { CodedError } from '../errors/coded-error';
import { CODES } from '../errors/codes';
import type { IdentityConfig } from './identity-config';

/** The parts of the SDK that the loader calls, and the only ones that the build keeps. */
export interface IdentitySdk {
  readonly initializeApp: (options: FirebaseOptions) => FirebaseApp;
  readonly initializeAuth: (app: FirebaseApp, deps: Dependencies) => Auth;
  readonly indexedDBLocalPersistence: Persistence;
  readonly connectAuthEmulator: (
    auth: Auth,
    url: string,
    options: { disableWarnings: boolean },
  ) => void;
}

/** Gives the `Auth` of the SDK, loading and starting the SDK on the first call. */
export type LoadIdentity = () => Promise<Auth>;

/**
 * The only `import()` of Firebase in the web. Each one names what it takes, so the bundler can leave
 * the rest of the SDK out. `firebase/auth` goes first because it already depends on the app, so the
 * second one finds its chunk loaded.
 */
export async function importIdentitySdk(): Promise<IdentitySdk> {
  const { connectAuthEmulator, indexedDBLocalPersistence, initializeAuth } =
    await import('firebase/auth');
  const { initializeApp } = await import('firebase/app');
  return { connectAuthEmulator, indexedDBLocalPersistence, initializeApp, initializeAuth };
}

/**
 * Starts Auth as ADR-0011 decides: `initializeAuth` and not `getAuth`, so the code of popups and
 * redirects stays out, and so does the emulator host that `getAuth` would read from a cookie named
 * `__FIREBASE_DEFAULTS__`. The session stays in IndexedDB. With an emulator, it connects right after
 * Auth starts, before any request, without the banner that the SDK would add to the page.
 */
function startAuth(sdk: IdentitySdk, config: IdentityConfig): Auth {
  const app = sdk.initializeApp({ apiKey: config.apiKey, projectId: config.projectId });
  const auth = sdk.initializeAuth(app, { persistence: sdk.indexedDBLocalPersistence });
  if (config.emulatorHost !== undefined) {
    sdk.connectAuthEmulator(auth, `http://${config.emulatorHost}`, { disableWarnings: true });
  }
  return auth;
}

/**
 * Loads the SDK the first time something asks for the session, and never before. Every call while
 * it loads, and after, gets the same `Auth`. If it fails, the call rejects with a code and nothing
 * else, and the next call tries again. `IDENTITY_SDK_UNAVAILABLE` means that the SDK never arrived,
 * as without network, which is not a bug. `IDENTITY_SDK_START_FAILED` means that it arrived and
 * refused the settings of the build, which is one.
 */
export function createIdentityLoader(
  config: IdentityConfig,
  importSdk: () => Promise<IdentitySdk> = importIdentitySdk,
): LoadIdentity {
  let loading: Promise<Auth> | undefined;

  async function load(): Promise<Auth> {
    let sdk: IdentitySdk;
    try {
      sdk = await importSdk();
    } catch {
      throw new CodedError(CODES.IDENTITY_SDK_UNAVAILABLE);
    }
    try {
      return startAuth(sdk, config);
    } catch {
      throw new CodedError(CODES.IDENTITY_SDK_START_FAILED);
    }
  }

  return () => {
    loading ??= load().catch((failure: unknown) => {
      loading = undefined;
      throw failure;
    });
    return loading;
  };
}
