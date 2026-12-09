import { afterEach, describe, expect, it, vi } from 'vitest';

import { deleteAccount } from '../../../src/features/delete-account/delete-account';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SENTINEL_TOKEN, fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

const API = 'http://api.test';
const PASSWORD = 'tomate azul lunes cuchara';
/** The ID token that the SDK keeps once it has checked the password again, with a new `auth_time`. */
const FRESH_TOKEN = 'fresh-id-token-after-reauthentication-7c6b';

/** The API: each request gets this answer, or the failure of the network. */
function api(answer: () => Promise<Response>) {
  const fetch = vi.fn<(request: Request) => Promise<Response>>(answer);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const answers = {
  deleted: () => Promise.resolve(new Response(null, { status: 204 })),
  error: (status: number, code: string) => () =>
    Promise.resolve(Response.json({ statusCode: status, code }, { status })),
  offline: () => Promise.reject(new TypeError('Failed to fetch')),
};

/**
 * The page as c14 finds it: a session that follows the SDK, with a verified person signed in whose
 * token is the old one until the SDK checks the password again, and the fresh one after.
 */
async function signedInPage(answer: () => Promise<Response> = answers.deleted) {
  const fetch = api(answer);
  const identity = fakeIdentity();
  const reportError = vi.fn<ReportHandledError>();
  const session = createSession(() => Promise.resolve(identity.auth), reportError);
  session.follow();
  await settle();
  const person = fakeUser();
  identity.emit(person);
  identity.auth.reauthenticate.mockImplementation(() => {
    person.getIdToken.mockResolvedValue(FRESH_TOKEN);
    return Promise.resolve(person);
  });
  const client = createApiClient(API, session);
  return { fetch, identity, person, session, client, reportError };
}

/** The requests that the API got, in order. */
function asked(fetch: ReturnType<typeof api>): string[] {
  return fetch.mock.calls.map(([request]) => `${request.method} ${new URL(request.url).pathname}`);
}

/** Everything that the page reported, as text. */
function reported(reportError: ReturnType<typeof vi.fn<ReportHandledError>>): string {
  return reportError.mock.calls
    .map(([error]) => JSON.stringify(error, Object.getOwnPropertyNames(error)))
    .join('\n');
}

// G2 § 15, c14, and ADR-0011, «Borrar la cuenta»: the password again, then `DELETE /me` with the
// new ID token, and then the page signs out. Each failure says what happened with a text of the
// catalog, and the password never goes further than the SDK.
describe('deleteAccount', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('when the account is deleted', () => {
    it('checks the password, deletes with the fresh token, and then signs out, in that order', async () => {
      const page = await signedInPage();
      const order: string[] = [];
      page.identity.auth.reauthenticate.mockImplementationOnce(() => {
        order.push('reauthenticate');
        page.person.getIdToken.mockResolvedValue(FRESH_TOKEN);
        return Promise.resolve(page.person);
      });
      page.fetch.mockImplementationOnce(() => {
        order.push('DELETE /me');
        return answers.deleted();
      });
      page.identity.auth.signOut.mockImplementationOnce(() => {
        order.push('sign out');
        return Promise.resolve();
      });

      const outcome = await deleteAccount(page, PASSWORD);

      expect(outcome).toEqual({ kind: 'deleted' });
      expect(order).toEqual(['reauthenticate', 'DELETE /me', 'sign out']);
      expect(page.identity.auth.reauthenticate).toHaveBeenCalledExactlyOnceWith(PASSWORD);
      expect(asked(page.fetch)).toEqual(['DELETE /me']);
      expect(page.fetch.mock.calls[0]?.[0].headers.get('Authorization')).toBe(
        `Bearer ${FRESH_TOKEN}`,
      );
      expect(page.session.state()).toEqual({ status: 'signed-out' });
      expect(page.reportError).not.toHaveBeenCalled();
    });

    // `auth.signOut()` of the SDK only clears this device, so it does not care that the user is gone.
    // If even that fails, the account is still deleted: the person goes on to c1, and the bug is
    // reported with its code alone.
    it('still says that the account is deleted when signing out on this device fails', async () => {
      const page = await signedInPage();
      page.identity.auth.signOut.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED),
      );

      await expect(deleteAccount(page, PASSWORD)).resolves.toEqual({ kind: 'deleted' });

      expect(page.reportError).toHaveBeenCalledOnce();
      expect(page.reportError.mock.calls[0]?.[0].code).toBe(CODES.IDENTITY_SIGN_OUT_FAILED);
    });
  });

  describe('when the password is not checked', () => {
    it('says that the password is wrong, under its field, and sends nothing', async () => {
      const page = await signedInPage();
      page.identity.auth.reauthenticate.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED),
      );

      await expect(deleteAccount(page, PASSWORD)).resolves.toEqual({
        kind: 'field-error',
        errorId: 'cuenta.borrar.error.contrasena',
      });
      expect(page.fetch).not.toHaveBeenCalled();
      expect(page.identity.auth.signOut).not.toHaveBeenCalled();
      expect(page.session.state()).toMatchObject({ status: 'signed-in', expired: false });
      expect(page.reportError).not.toHaveBeenCalled();
    });

    it.each([
      [CODES.IDENTITY_SIGN_IN_THROTTLED, 'sesion.iniciar.bloqueo'],
      [CODES.IDENTITY_NETWORK_FAILED, 'comun.sin_conexion'],
      [CODES.IDENTITY_SDK_UNAVAILABLE, 'comun.sin_conexion'],
      [CODES.IDENTITY_SESSION_ENDED, 'comun.error_servidor'],
      [CODES.IDENTITY_SDK_START_FAILED, 'comun.error_servidor'],
    ] as const)('says %s with %s, sends nothing and reports nothing', async (code, errorId) => {
      const page = await signedInPage();
      page.identity.auth.reauthenticate.mockRejectedValueOnce(new CodedError(code));

      await expect(deleteAccount(page, PASSWORD)).resolves.toEqual({ kind: 'error', errorId });
      expect(page.fetch).not.toHaveBeenCalled();
      expect(page.reportError).not.toHaveBeenCalled();
    });

    it.each([
      new CodedError(CODES.IDENTITY_REAUTHENTICATION_FAILED),
      new Error(`Something else, with ${PASSWORD}`),
    ])(
      'reports any other failure with its code alone, never the password (%#)',
      async (failure) => {
        const page = await signedInPage();
        page.identity.auth.reauthenticate.mockRejectedValueOnce(failure);

        await expect(deleteAccount(page, PASSWORD)).resolves.toEqual({
          kind: 'error',
          errorId: 'comun.error_servidor',
        });
        expect(page.fetch).not.toHaveBeenCalled();
        expect(page.reportError).toHaveBeenCalledOnce();
        expect(page.reportError.mock.calls[0]?.[0].code).toBe(
          CODES.IDENTITY_REAUTHENTICATION_FAILED,
        );
        expect(reported(page.reportError)).not.toContain(PASSWORD);
      },
    );
  });

  describe('when the API does not delete the account', () => {
    // D-DELETE: the account of the README cannot be deleted, and the person stays in.
    it('says that the account of the README cannot be deleted, and stays signed in', async () => {
      const page = await signedInPage(answers.error(403, 'ACCOUNT_PROTECTED'));

      await expect(deleteAccount(page, PASSWORD)).resolves.toEqual({
        kind: 'error',
        errorId: 'cuenta.borrar.error.demo',
      });
      expect(page.identity.auth.signOut).not.toHaveBeenCalled();
      expect(page.session.state()).toMatchObject({ status: 'signed-in', expired: false });
      expect(page.reportError).not.toHaveBeenCalled();
    });

    // D-DELETERECENT: right after the SDK checked the password, the sign-in is a few seconds old. A
    // refusal means that the clocks disagree by more than 5 minutes, or a bug: worth knowing.
    it('reports a sign-in that the API finds not recent, with its code alone', async () => {
      const page = await signedInPage(answers.error(403, 'SIGN_IN_NOT_RECENT'));

      await expect(deleteAccount(page, PASSWORD)).resolves.toEqual({
        kind: 'error',
        errorId: 'comun.error_servidor',
      });
      expect(page.reportError).toHaveBeenCalledOnce();
      expect(page.reportError.mock.calls[0]?.[0].code).toBe(
        CODES.ACCOUNT_DELETION_SIGN_IN_NOT_RECENT,
      );
      expect(reported(page.reportError)).not.toContain(PASSWORD);
      expect(reported(page.reportError)).not.toContain(FRESH_TOKEN);
    });

    // The state of the API, not a bug of the web: Identity Platform did not answer, the instance was
    // busy, the guard refused the email, or the API failed and reported it itself.
    it.each([
      [403, 'EMAIL_NOT_VERIFIED'],
      [503, 'IDENTITY_PROVIDER_UNAVAILABLE'],
      [503, 'ACCOUNT_DELETION_BUSY'],
      [500, 'ACCOUNT_DELETION_NOT_COMMITTED'],
      [500, 'IDENTITY_PROVIDER_FAILED'],
    ])('says %i %s with the error of the server, and reports nothing', async (status, code) => {
      const page = await signedInPage(answers.error(status, code));

      await expect(deleteAccount(page, PASSWORD)).resolves.toEqual({
        kind: 'error',
        errorId: 'comun.error_servidor',
      });
      expect(page.identity.auth.signOut).not.toHaveBeenCalled();
      expect(page.session.state()).toMatchObject({ status: 'signed-in' });
      expect(page.reportError).not.toHaveBeenCalled();
    });

    // A session that the API refuses: c15 takes the place of the screen (ADR-0011).
    it('lets a 401 end the session, for c15', async () => {
      const page = await signedInPage(answers.error(401, 'IDENTITY_TOKEN_REVOKED'));

      await expect(deleteAccount(page, PASSWORD)).resolves.toEqual({
        kind: 'error',
        errorId: 'comun.error_servidor',
      });
      expect(page.session.state()).toEqual({
        status: 'signed-in',
        emailVerified: true,
        expired: true,
      });
      expect(page.reportError).not.toHaveBeenCalled();
    });

    it('says that there is no connection when the request never gets an answer', async () => {
      const page = await signedInPage(answers.offline);

      await expect(deleteAccount(page, PASSWORD)).resolves.toEqual({
        kind: 'error',
        errorId: 'comun.sin_conexion',
      });
      expect(page.reportError).not.toHaveBeenCalled();
    });

    it('says that there is no connection when the SDK cannot give the token', async () => {
      const page = await signedInPage();
      page.identity.auth.reauthenticate.mockImplementationOnce(() => {
        page.person.getIdToken.mockRejectedValue(new Error('auth/network-request-failed'));
        return Promise.resolve(page.person);
      });

      await expect(deleteAccount(page, PASSWORD)).resolves.toEqual({
        kind: 'error',
        errorId: 'comun.sin_conexion',
      });
      expect(page.fetch).not.toHaveBeenCalled();
      expect(page.reportError).not.toHaveBeenCalled();
    });

    // From the independent verification of T13.2: the account checked is no longer the session's.
    it('sends nothing when another account signs in while the SDK checks the password', async () => {
      const page = await signedInPage();
      const other = fakeUser({ uid: 'uid-other', tokens: ['other-token'] });
      page.identity.auth.reauthenticate.mockImplementation(() => {
        page.identity.emit(other);
        return Promise.resolve(page.person);
      });

      await expect(deleteAccount(page, PASSWORD)).resolves.toEqual({
        kind: 'error',
        errorId: 'comun.error_servidor',
      });
      expect(page.fetch).not.toHaveBeenCalled();
      expect(page.identity.auth.signOut).not.toHaveBeenCalled();
      expect(page.reportError).not.toHaveBeenCalled();
    });
  });

  // From the independent verification of T13.2: the API reports its own failures (ADR-0011).
  it.each([
    [500, 'IDENTITY_PROVIDER_FAILED'],
    [500, 'ACCOUNT_DELETION_NOT_COMMITTED'],
    [503, 'ACCOUNT_DELETION_BUSY'],
    [503, 'IDENTITY_PROVIDER_UNAVAILABLE'],
  ])(
    'says comun.error_servidor for %i %s, reports nothing and stays signed in',
    async (status, code) => {
      const page = await signedInPage(answers.error(status, code));

      await expect(deleteAccount(page, PASSWORD)).resolves.toEqual({
        kind: 'error',
        errorId: 'comun.error_servidor',
      });
      expect(page.reportError).not.toHaveBeenCalled();
      expect(page.identity.auth.signOut).not.toHaveBeenCalled();
    },
  );
});

// Kept apart from the cases above: a token that was never renewed must never reach `DELETE /me`.
describe('the token of DELETE /me', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is the one of the check of the password, never the one that the page had before', async () => {
    const page = await signedInPage();

    await deleteAccount(page, PASSWORD);

    const sent = page.fetch.mock.calls.map(([request]) => request.headers.get('Authorization'));
    expect(sent).toEqual([`Bearer ${FRESH_TOKEN}`]);
    expect(sent).not.toContain(`Bearer ${SENTINEL_TOKEN}`);
  });
});
