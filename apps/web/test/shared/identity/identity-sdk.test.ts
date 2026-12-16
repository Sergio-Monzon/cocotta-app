import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { IdentityConfig } from '../../../src/shared/identity/identity-config';
import type { EmailReturn } from '../../../src/shared/identity/identity-loader';

// What the installed SDK does when the email was verified outside the page, as on the page of Google
// (D-EMAILPAGE, ADR-0011), and the page loads again. The SDK is the real one, over answers of
// Identity Platform made up here: nothing leaves the test. Its Node build keeps the session in a
// memory that outlives one app, so deleting the app and starting another is a new load of the page.
const CONFIG: IdentityConfig = {
  apiKey: 'web-key-for-the-tests',
  projectId: 'cocotta-test',
  emulatorHost: undefined,
};
const RETURN: EmailReturn = {
  verifyUrl: 'https://cocotta.test/verify-email',
  resetUrl: 'https://cocotta.test/sign-in',
};
const EMAIL = 'demo@example.com';

/** Whether the account has its email verified in Identity Platform. */
let verified = false;
/** The requests that the SDK made, by the last part of their path, and their bodies. */
let requests: { name: string; body: string }[] = [];

/** An ID token that says what Identity Platform knew when it gave it, as a JWT without a signature. */
function idToken(): string {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    sub: 'uid',
    iat: now,
    exp: now + 3600,
    auth_time: now,
    email_verified: verified,
  };
  return ['{}', JSON.stringify(claims), 'signature']
    .map((part) => Buffer.from(part).toString('base64url'))
    .join('.');
}

function answer(name: string): Record<string, unknown> {
  switch (name) {
    case 'accounts:signInWithPassword':
      return {
        localId: 'uid',
        email: EMAIL,
        idToken: idToken(),
        refreshToken: 'r',
        expiresIn: 3600,
      };
    case 'accounts:lookup':
      return { users: [{ localId: 'uid', email: EMAIL, emailVerified: verified }] };
    case 'token':
      return { access_token: idToken(), refresh_token: 'r', expires_in: 3600 };
    default:
      return { email: EMAIL };
  }
}

/** The bodies of the requests called `name`. */
function bodiesOf(name: string): string[] {
  return requests.filter((request) => request.name === name).map(({ body }) => body);
}

/** Loads the page: a new app of the SDK, which finds the session that the last one left. */
async function loadPage() {
  const { deleteApp, getApps } = await import('firebase/app');
  await Promise.all(getApps().map((app) => deleteApp(app)));
  const { createIdentityLoader } = await import('../../../src/shared/identity/identity-loader');
  return createIdentityLoader(CONFIG, RETURN)();
}

describe('the installed SDK, when the email was verified outside the page', () => {
  beforeEach(async () => {
    verified = false;
    requests = [];
    // The SDK keeps the `fetch` that it finds when it loads.
    vi.resetModules();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init: { body: string }) => {
        const name = new URL(url).pathname.split('/').at(-1) ?? '';
        requests.push({ name, body: init.body });
        return Promise.resolve(Response.json(answer(name)));
      }),
    );
    const before = await loadPage();
    await before.signIn(EMAIL, 'tomate azul lunes cuchara');
    requests = [];
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads the email as verified on the next load, and keeps the token that says it is not', async () => {
    verified = true;

    const identity = await loadPage();
    const next = vi.fn();
    identity.onIdTokenChanged(next);

    await vi.waitFor(() => {
      expect(next).toHaveBeenCalled();
    });
    const [person, tokenIsStale] = next.mock.calls[0] as [
      { emailVerified: boolean; getIdTokenResult: () => Promise<{ claims: object }> },
      boolean,
    ];
    expect(person.emailVerified).toBe(true);
    expect((await person.getIdTokenResult()).claims).toMatchObject({ email_verified: false });
    expect(tokenIsStale).toBe(true);
    // It read the account again, and asked for no new token.
    expect(bodiesOf('accounts:lookup')).toHaveLength(1);
    expect(bodiesOf('token')).toHaveLength(0);

    // `getIdToken(true)` is what ends it: the listener hears of a token that agrees.
    await identity.refreshUser();
    await vi.waitFor(() => {
      expect(next).toHaveBeenLastCalledWith(person, false);
    });
    expect(bodiesOf('token')).toHaveLength(1);
  });

  it('asks for no new token when the one it keeps already says that the email is verified', async () => {
    verified = true;
    const signedIn = await loadPage();
    await signedIn.signIn(EMAIL, 'tomate azul lunes cuchara');
    requests = [];

    const identity = await loadPage();
    const next = vi.fn();
    identity.onIdTokenChanged(next);

    await vi.waitFor(() => {
      expect(next).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ emailVerified: true }),
        false,
      );
    });
    expect(bodiesOf('token')).toHaveLength(0);
  });

  it('sends the address of the way back with each email, and asks for no link to the app', async () => {
    const identity = await loadPage();
    const next = vi.fn();
    identity.onIdTokenChanged(next);
    await vi.waitFor(() => {
      expect(next).toHaveBeenCalled();
    });

    await identity.sendEmailVerification();
    await identity.sendPasswordResetEmail(EMAIL);

    const [verification, reset] = bodiesOf('accounts:sendOobCode').map(
      (body) => JSON.parse(body) as Record<string, unknown>,
    );
    expect(verification).toMatchObject({
      requestType: 'VERIFY_EMAIL',
      continueUrl: RETURN.verifyUrl,
    });
    expect(reset).toMatchObject({ requestType: 'PASSWORD_RESET', continueUrl: RETURN.resetUrl });
    expect(verification).not.toHaveProperty('canHandleCodeInApp');
    expect(reset).not.toHaveProperty('canHandleCodeInApp');
  });
});
