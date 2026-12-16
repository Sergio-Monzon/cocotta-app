// The Firebase web SDK, loaded only when the page needs the session (ADR-0011). It weighs about a
// third of the rest of the JavaScript, so it never goes in the entry chunk: this is the only file
// in the web that loads it, and only with `import()`. ESLint refuses `firebase` anywhere else, and
// a static import of it here too, which would pull it into the chunk of whoever imports this file.
// Types leave nothing in the JavaScript, so they may come from the SDK.
//
// Who uses it: `main.tsx` creates one loader with `createIdentityLoader`, from the settings of the
// build and the addresses of the way back from an email (D-EMAILPAGE), and hands it to the session
// of the page (`shared/session/session.ts`, T10.5), which loads it after the first paint. The loader
// gives an `Identity` over the `Auth` of the SDK: the session follows the person with its
// `onIdTokenChanged`, and signs in and out with it (T10.6), and the API client asks the `User` of
// the SDK for the token of each request with its `getIdToken` method.
//
// Methods of the objects that the SDK returns, as `onIdTokenChanged` and `signOut` of `Auth`, or
// `reload`, `getIdToken` and `getIdTokenResult` of `User`, are always in the build, so nothing
// joins the `import()` for them: the functions `onIdTokenChanged` and `signOut` of `firebase/auth`
// only call those methods, and the methods `reload` and `getIdTokenResult` only call their functions
// (`@firebase/auth` 1.13.12). A function that is not a method, as `signInWithEmailAndPassword`,
// `sendEmailVerification`, the three of the password reset, `applyActionCode` or
// `reauthenticateWithCredential` and `EmailAuthProvider`, joins `IdentitySdk` and the `import()`
// below by its name, so that the build leaves the rest of the SDK out. Each failure of the SDK
// becomes a `CodedError` without its cause: a `FirebaseError` may carry the email in `customData`.
import type { FirebaseApp, FirebaseOptions } from 'firebase/app';
import type {
  ActionCodeSettings,
  Auth,
  AuthCredential,
  Dependencies,
  EmailAuthProvider,
  Persistence,
  Unsubscribe,
  User,
  UserCredential,
} from 'firebase/auth';

import { CodedError } from '../errors/coded-error';
import { CODES } from '../errors/codes';
import type { IdentityConfig } from './identity-config';
import {
  passwordResetFailure,
  resetEmailAsSent,
  resetEmailFailure,
  signInFailure,
  reauthenticationFailure,
  verificationCodeFailure,
  verificationFailure,
} from './identity-failures';

/**
 * The language of the emails of Identity Platform, the one of the interface. The SDK sends it with
 * each request (`X-Firebase-Locale`), and sends none on its own.
 */
const EMAIL_LANGUAGE = 'es';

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
  readonly signInWithEmailAndPassword: (
    auth: Auth,
    email: string,
    password: string,
  ) => Promise<UserCredential>;
  readonly sendEmailVerification: (user: User, settings: ActionCodeSettings) => Promise<void>;
  readonly sendPasswordResetEmail: (
    auth: Auth,
    email: string,
    settings: ActionCodeSettings,
  ) => Promise<void>;
  readonly verifyPasswordResetCode: (auth: Auth, code: string) => Promise<string>;
  readonly confirmPasswordReset: (
    auth: Auth,
    oobCode: string,
    newPassword: string,
  ) => Promise<void>;
  readonly applyActionCode: (auth: Auth, oobCode: string) => Promise<void>;
  /** Only its static `credential`, which builds the credential of an email and a password. */
  readonly EmailAuthProvider: Pick<typeof EmailAuthProvider, 'credential'>;
  readonly reauthenticateWithCredential: (
    user: User,
    credential: AuthCredential,
  ) => Promise<UserCredential>;
}

/**
 * Where the page of Google that the links of the emails open offers to go back to (D-EMAILPAGE), as
 * whole addresses of this web. `main.tsx` makes them, because the paths belong to the features.
 */
export interface EmailReturn {
  /** After verifying the email: c7, which leads on an account already verified. */
  readonly verifyUrl: string;
  /** After setting a new password: c1. */
  readonly resetUrl: string;
}

/** What the page can do with the `Auth` of the SDK, each failure already a `CodedError`. */
export interface Identity {
  /**
   * Tells `next` of each sign-in, sign-out and new ID token, starting with the session that the SDK
   * finds in IndexedDB, and whether the ID token that the SDK keeps is behind the person: it still
   * says that the email is not verified, while the person has it verified. It asks for no new token.
   * It returns how to stop.
   */
  readonly onIdTokenChanged: (
    next: (user: User | null, tokenIsStale: boolean) => void,
  ) => Unsubscribe;
  /**
   * Signs in with an email and a password, and gives the person. Rejects with the `CodedError` of
   * `signInFailure`, never with the error of the SDK, which may carry the email.
   */
  readonly signIn: (email: string, password: string) => Promise<User>;
  /** Signs out on this device. Rejects with `IDENTITY_SIGN_OUT_FAILED`. */
  readonly signOut: () => Promise<void>;
  /**
   * Sends the person signed in another email to verify their address (c7). Rejects with the
   * `CodedError` of `verificationFailure`, or with `IDENTITY_SESSION_ENDED` if no one is signed in.
   */
  readonly sendEmailVerification: () => Promise<void>;
  /**
   * Reads the person signed in again from Identity Platform, and then takes a new ID token, so that
   * the page and the API see whether the email is verified now (c7). Gives the same `User`, read
   * again in place. Rejects as `sendEmailVerification` does.
   */
  readonly refreshUser: () => Promise<User>;
  /**
   * Asks Identity Platform to email a link to reset the password of `email` (c8). It resolves the
   * same whether the address has an account or not (AUTH-2), and rejects with the `CodedError` of
   * `resetEmailFailure`. Nobody needs to be signed in.
   */
  readonly sendPasswordResetEmail: (email: string) => Promise<void>;
  /**
   * Checks the code of a link to reset the password, without using it, and gives the email of its
   * account (c9). Rejects with the `CodedError` of `passwordResetFailure`.
   */
  readonly checkPasswordResetCode: (code: string) => Promise<string>;
  /**
   * Sets the new password with the code of the link, which it uses up (c9). Rejects as
   * `checkPasswordResetCode` does.
   */
  readonly confirmPasswordReset: (code: string, password: string) => Promise<void>;
  /**
   * Applies the code of a link to verify the email, which it uses up (c9). Nobody needs to be signed
   * in, and the person signed in, if any, keeps the token that they had: only `refreshUser` takes a
   * new one. Rejects with the `CodedError` of `verificationCodeFailure`.
   */
  readonly applyVerificationCode: (code: string) => Promise<void>;
  /**
   * Checks the password of the person signed in again, with their email (c14), and gives the same
   * `User`, which keeps the new ID token of the check: `getIdToken()` gives it from then on. Rejects
   * with the `CodedError` of `reauthenticationFailure`, never with the error of the SDK, or with
   * `IDENTITY_SESSION_ENDED` if no one is signed in.
   */
  readonly reauthenticate: (password: string) => Promise<User>;
}

/** Gives the `Identity` of the SDK, loading and starting the SDK on the first call. */
export type LoadIdentity = () => Promise<Identity>;

/**
 * The only `import()` of Firebase in the web. Each one names what it takes, so the bundler can leave
 * the rest of the SDK out. `firebase/auth` goes first because it already depends on the app, so the
 * second one finds its chunk loaded.
 */
export async function importIdentitySdk(): Promise<IdentitySdk> {
  const {
    applyActionCode,
    confirmPasswordReset,
    connectAuthEmulator,
    EmailAuthProvider,
    indexedDBLocalPersistence,
    initializeAuth,
    reauthenticateWithCredential,
    sendEmailVerification,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    verifyPasswordResetCode,
  } = await import('firebase/auth');
  const { initializeApp } = await import('firebase/app');
  return {
    applyActionCode,
    confirmPasswordReset,
    connectAuthEmulator,
    EmailAuthProvider,
    indexedDBLocalPersistence,
    initializeApp,
    initializeAuth,
    reauthenticateWithCredential,
    sendEmailVerification,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    verifyPasswordResetCode,
  };
}

/**
 * Whether the ID token that the SDK keeps still says that the email of a verified person is not.
 * `getIdTokenResult` gives the kept token, and asks Google for another only from five minutes
 * before it expires (`isExpired` of `StsTokenManager`). So a token that cannot be read was due to be
 * renewed and could not be: the SDK no longer gives the old one, and the next will be new, not
 * behind.
 */
async function isTokenStale(user: User): Promise<boolean> {
  try {
    const { claims } = await user.getIdTokenResult();
    return claims.email_verified !== true;
  } catch {
    return false;
  }
}

/** The identity over a started `Auth`. Neither the email nor the password is kept or written. */
function identityOf(sdk: IdentitySdk, auth: Auth, emailReturn: EmailReturn): Identity {
  /** The person signed in now, or the end of the session if there is none. */
  function signedIn(): User {
    if (auth.currentUser === null) throw new CodedError(CODES.IDENTITY_SESSION_ENDED);
    return auth.currentUser;
  }

  return {
    // When the page loads, the SDK reads the person again and keeps their ID token
    // (`reloadAndSetCurrentUserOrClear` and `_reloadWithoutSaving`, `@firebase/auth` 1.13.12). After
    // a verification outside the page, the person is verified and the token is not, for up to an
    // hour. Reading the token takes a moment, so a change that arrives meanwhile drops the reading.
    onIdTokenChanged(next) {
      let changes = 0;
      const stop = auth.onIdTokenChanged((user) => {
        changes += 1;
        const change = changes;
        if (user?.emailVerified !== true) {
          next(user, false);
          return;
        }
        void isTokenStale(user).then((stale) => {
          if (change === changes) next(user, stale);
        });
      });
      return () => {
        changes += 1;
        stop();
      };
    },
    async signIn(email, password) {
      try {
        const { user } = await sdk.signInWithEmailAndPassword(auth, email, password);
        return user;
      } catch (failure) {
        throw signInFailure(failure);
      }
    },
    async signOut() {
      try {
        await auth.signOut();
      } catch {
        throw new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED);
      }
    },
    async sendEmailVerification() {
      const user = signedIn();
      try {
        await sdk.sendEmailVerification(user, { url: emailReturn.verifyUrl });
      } catch (failure) {
        throw verificationFailure(failure);
      }
    },
    // `reload` and `getIdToken(true)` are methods of the `User`, always in the build: the function
    // `reload(user)` of `firebase/auth` is what the method calls. Both tell the listener of
    // `onIdTokenChanged` with the same `User` (`_notifyListenersIfCurrent`), so the session sees
    // `emailVerified` as it is now. The new token goes second, so that it says at least what the
    // reading said.
    async refreshUser() {
      const user = signedIn();
      try {
        await user.reload();
        await user.getIdToken(true);
      } catch (failure) {
        throw verificationFailure(failure);
      }
      return user;
    },
    // The three functions of the password reset work on the `Auth`, with no one signed in. The `url`
    // of both emails is only the way back that the page of Google offers (D-EMAILPAGE), not the
    // address of the link: Identity Platform refuses it, with `auth/unauthorized-continue-uri`, when
    // its domain is not in `authorizedDomains`, and c9 ignores any `continueUrl` (ADR-0011).
    async sendPasswordResetEmail(email) {
      try {
        await sdk.sendPasswordResetEmail(auth, email, { url: emailReturn.resetUrl });
      } catch (failure) {
        if (resetEmailAsSent(failure)) return;
        throw resetEmailFailure(failure);
      }
    },
    async checkPasswordResetCode(code) {
      try {
        return await sdk.verifyPasswordResetCode(auth, code);
      } catch (failure) {
        throw passwordResetFailure(failure);
      }
    },
    async confirmPasswordReset(code, password) {
      try {
        await sdk.confirmPasswordReset(auth, code, password);
      } catch (failure) {
        throw passwordResetFailure(failure);
      }
    },
    // `applyActionCode` sends the code alone to `accounts:update`, with no token of anyone, and
    // tells no listener: the `User` signed in here, if any, keeps its old reading and its old token.
    async applyVerificationCode(code) {
      try {
        await sdk.applyActionCode(auth, code);
      } catch (failure) {
        throw verificationCodeFailure(failure);
      }
    },
    // `reauthenticateWithCredential` stores the new ID token of the check on the same `User`
    // (`_updateTokensIfNecessary`, `@firebase/auth` 1.13.11), with a new `auth_time`, and tells the
    // listener of `onIdTokenChanged` with that `User`. So the next `getIdToken()`, without forcing
    // it, already gives the token that `DELETE /me` needs (D-DELETERECENT).
    async reauthenticate(password) {
      const user = signedIn();
      if (user.email === null) throw new CodedError(CODES.IDENTITY_REAUTHENTICATION_FAILED);
      try {
        const credential = sdk.EmailAuthProvider.credential(user.email, password);
        await sdk.reauthenticateWithCredential(user, credential);
      } catch (failure) {
        throw reauthenticationFailure(failure);
      }
      return user;
    },
  };
}

/**
 * Starts Auth as ADR-0011 decides: `initializeAuth` and not `getAuth`, so the code of popups and
 * redirects stays out, and so does the emulator host that `getAuth` would read from a cookie named
 * `__FIREBASE_DEFAULTS__`. The session stays in IndexedDB, and the emails come in Spanish. With an
 * emulator, it connects right after Auth starts, before any request, without the banner that the SDK
 * would add to the page.
 */
function startAuth(sdk: IdentitySdk, config: IdentityConfig): Auth {
  const app = sdk.initializeApp({ apiKey: config.apiKey, projectId: config.projectId });
  const auth = sdk.initializeAuth(app, { persistence: sdk.indexedDBLocalPersistence });
  auth.languageCode = EMAIL_LANGUAGE;
  if (config.emulatorHost !== undefined) {
    sdk.connectAuthEmulator(auth, `http://${config.emulatorHost}`, { disableWarnings: true });
  }
  return auth;
}

/**
 * Loads the SDK the first time something asks for the session, and never before. Every call while
 * it loads, and after, gets the same `Identity`, over the same `Auth`. If it fails, the call rejects
 * with a code and nothing else, and the next call tries again. `IDENTITY_SDK_UNAVAILABLE` means that
 * the SDK never arrived, as without network, which is not a bug. `IDENTITY_SDK_START_FAILED` means
 * that it arrived and refused the settings of the build, which is one.
 */
export function createIdentityLoader(
  config: IdentityConfig,
  emailReturn: EmailReturn,
  importSdk: () => Promise<IdentitySdk> = importIdentitySdk,
): LoadIdentity {
  let loading: Promise<Identity> | undefined;

  async function load(): Promise<Identity> {
    let sdk: IdentitySdk;
    try {
      sdk = await importSdk();
    } catch {
      throw new CodedError(CODES.IDENTITY_SDK_UNAVAILABLE);
    }
    try {
      return identityOf(sdk, startAuth(sdk, config), emailReturn);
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
