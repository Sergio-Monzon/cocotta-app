import { afterEach, describe, expect, it, vi } from 'vitest';

import { signInToAccount } from '../../../src/features/sign-in/sign-in';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { SENTINEL_TOKEN, fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

const API = 'http://api.test';
const EMAIL = 'demo@example.com';
const PASSWORD = 'tomate azul lunes cuchara';
const CREDENTIALS = { email: EMAIL, password: PASSWORD };

/**
 * The account of the README, as `GET /me` gives it (ADR-0011): with the question of onboarding
 * answered, unless the test says otherwise.
 */
function account(emailVerified = true, onboardingAnswer: 'gusto' | null = 'gusto') {
  return {
    alias: 'demo',
    emailVerified,
    timeZone: 'Europe/Madrid',
    pendingTimeZone: null,
    onboardingAnswer,
    aliasChange: { allowed: true, firstAllowedOn: '2026-12-03' },
    accessibility: null,
    avatar: { kind: 'initial' },
  };
}

/** The API: each request gets this answer, or the failure of the network. */
function api(answer: () => Promise<Response>) {
  const fetch = vi.fn<(request: Request) => Promise<Response>>(answer);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const answers = {
  account:
    (emailVerified = true, onboardingAnswer: 'gusto' | null = 'gusto') =>
    () =>
      Promise.resolve(Response.json(account(emailVerified, onboardingAnswer))),
  error: (status: number, code: string) => () =>
    Promise.resolve(Response.json({ statusCode: status, code }, { status })),
  nest500: () =>
    Promise.resolve(Response.json({ statusCode: 500, message: 'Internal' }, { status: 500 })),
  offline: () => Promise.reject(new TypeError('Failed to fetch')),
};

/** The page as the sign-in screen finds it: a session that follows the SDK, signed out. */
async function signedOutPage(answer: () => Promise<Response> = answers.account()) {
  const fetch = api(answer);
  const identity = fakeIdentity();
  const reportError = vi.fn<ReportHandledError>();
  const session = createSession(() => Promise.resolve(identity.auth), reportError);
  session.follow();
  await settle();
  identity.emit(null);
  const client = createApiClient(API, session);
  return { fetch, identity, session, client, reportError };
}

/** The paths that the API was asked for, in order. */
function asked(fetch: ReturnType<typeof api>): string[] {
  return fetch.mock.calls.map(([request]) => `${request.method} ${new URL(request.url).pathname}`);
}

/** Everything that the page reported, as text. */
function reported(reportError: ReturnType<typeof vi.fn<ReportHandledError>>): string {
  return reportError.mock.calls
    .map(([error]) => JSON.stringify(error, Object.getOwnPropertyNames(error)))
    .join('\n');
}

// G2 § 15, c1 to c3, and «El recorrido»: sign in with Identity Platform, then ask the API for the
// account, and only then is the person in. Every failure leaves the page signed out, with the text
// of the catalog that says what happened, and never which field was wrong (AUTH-2).
describe('signInToAccount', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('when Identity Platform refuses', () => {
    it('gives the neutral error to wrong credentials, and asks the API nothing', async () => {
      const page = await signedOutPage();
      page.identity.auth.signIn.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_CREDENTIALS_REJECTED),
      );

      const outcome = await signInToAccount(page, CREDENTIALS);

      expect(outcome).toEqual({ signedIn: false, errorId: 'sesion.iniciar.error' });
      expect(page.fetch).not.toHaveBeenCalled();
      expect(page.reportError).not.toHaveBeenCalled();
    });

    it('gives the throttle its own neutral error (D-BRUTE)', async () => {
      const page = await signedOutPage();
      page.identity.auth.signIn.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_SIGN_IN_THROTTLED),
      );

      await expect(signInToAccount(page, CREDENTIALS)).resolves.toEqual({
        signedIn: false,
        errorId: 'sesion.iniciar.bloqueo',
      });
    });

    it.each([CODES.IDENTITY_NETWORK_FAILED, CODES.IDENTITY_SDK_UNAVAILABLE])(
      'says that there is no connection when %s',
      async (code) => {
        const page = await signedOutPage();
        page.identity.auth.signIn.mockRejectedValueOnce(new CodedError(code));

        await expect(signInToAccount(page, CREDENTIALS)).resolves.toEqual({
          signedIn: false,
          errorId: 'comun.sin_conexion',
        });
        expect(page.reportError).not.toHaveBeenCalled();
      },
    );

    // The session already reported that the SDK refused the settings of the build, once.
    it('says that something failed on our side when the SDK cannot start, and reports nothing more', async () => {
      const page = await signedOutPage();
      page.identity.auth.signIn.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_SDK_START_FAILED),
      );

      await expect(signInToAccount(page, CREDENTIALS)).resolves.toEqual({
        signedIn: false,
        errorId: 'comun.error_servidor',
      });
      expect(page.reportError).not.toHaveBeenCalled();
    });

    // A project without the password provider, or a wrong key: a bug of the settings, which goes to
    // Sentry as its code, with neither the email nor the password.
    it('says that something failed on our side, and reports the code of an unexpected failure', async () => {
      const page = await signedOutPage();
      page.identity.auth.signIn.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_SIGN_IN_FAILED),
      );

      await expect(signInToAccount(page, CREDENTIALS)).resolves.toEqual({
        signedIn: false,
        errorId: 'comun.error_servidor',
      });
      expect(page.reportError).toHaveBeenCalledOnce();
      expect(page.reportError.mock.calls[0]?.[0].code).toBe(CODES.IDENTITY_SIGN_IN_FAILED);
      expect(reported(page.reportError)).not.toContain(EMAIL);
      expect(reported(page.reportError)).not.toContain(PASSWORD);
    });

    it('takes anything that is not a code of ours as a failure on our side', async () => {
      const page = await signedOutPage();
      page.identity.auth.signIn.mockRejectedValueOnce(new Error(`Firebase: ${EMAIL}`));

      await expect(signInToAccount(page, CREDENTIALS)).resolves.toEqual({
        signedIn: false,
        errorId: 'comun.error_servidor',
      });
      expect(page.reportError).toHaveBeenCalledOnce();
      expect(page.reportError.mock.calls[0]?.[0].code).toBe(CODES.IDENTITY_SIGN_IN_FAILED);
      expect(reported(page.reportError)).not.toContain(EMAIL);
    });
  });

  describe('once Identity Platform lets the person in', () => {
    it('signs in with what was written, and asks the API for the account with the token', async () => {
      const page = await signedOutPage();

      const outcome = await signInToAccount(page, CREDENTIALS);

      expect(page.identity.auth.signIn).toHaveBeenCalledExactlyOnceWith(EMAIL, PASSWORD);
      expect(asked(page.fetch)).toEqual(['GET /me']);
      expect(page.fetch.mock.calls[0]?.[0].headers.get('Authorization')).toBe(
        `Bearer ${SENTINEL_TOKEN}`,
      );
      expect(outcome).toEqual({ signedIn: true, emailVerified: true, onboarded: true });
      expect(page.session.state()).toMatchObject({ status: 'signed-in' });
    });

    // D-PASSWORD: without its email verified, the account only sees c7.
    it('says that the email is not verified, as the API says', async () => {
      const page = await signedOutPage(answers.account(false));

      await expect(signInToAccount(page, CREDENTIALS)).resolves.toEqual({
        signedIn: true,
        emailVerified: false,
        onboarded: true,
      });
    });

    it('says that the email is not verified when the SDK says so, whatever the API said', async () => {
      const page = await signedOutPage(answers.account(true));
      page.identity.auth.signIn.mockResolvedValueOnce(fakeUser({ emailVerified: false }));

      await expect(signInToAccount(page, CREDENTIALS)).resolves.toEqual({
        signedIn: true,
        emailVerified: false,
        onboarded: true,
      });
    });

    // D-ONBOARDING: an account whose question has no answer is asked again on each sign-in.
    it('says that the question of onboarding has no answer yet, as the API says', async () => {
      const page = await signedOutPage(answers.account(true, null));

      await expect(signInToAccount(page, CREDENTIALS)).resolves.toEqual({
        signedIn: true,
        emailVerified: true,
        onboarded: false,
      });
    });

    // D-ACCSYNC and D-ACCSYNCAPI: the choices of ACC-1 come in the same `GET /me`.
    it('hands the choices of the account to the sync of ACC-1, from the same read', async () => {
      const choices = { theme: 'dark', contrast: 'more', motion: 'system', textScale: 1.25 };
      const page = await signedOutPage(() =>
        Promise.resolve(Response.json({ ...account(), accessibility: choices })),
      );
      const accessibility = { signedIn: vi.fn() };

      await signInToAccount({ ...page, accessibility }, CREDENTIALS);

      expect(accessibility.signedIn).toHaveBeenCalledExactlyOnceWith(choices);
      expect(asked(page.fetch)).toEqual(['GET /me']);
    });

    it('hands over none for an account that has no choices yet', async () => {
      const page = await signedOutPage();
      const accessibility = { signedIn: vi.fn() };

      await signInToAccount({ ...page, accessibility }, CREDENTIALS);

      expect(accessibility.signedIn).toHaveBeenCalledExactlyOnceWith(null);
    });

    it('hands nothing over when the sign-in does not hold', async () => {
      const page = await signedOutPage(answers.error(401, 'ACCOUNT_NOT_FOUND'));
      const accessibility = { signedIn: vi.fn() };

      await signInToAccount({ ...page, accessibility }, CREDENTIALS);

      expect(accessibility.signedIn).not.toHaveBeenCalled();
    });
  });

  // ADR-0011: the guard only lets in a token whose account exists here. A user of Identity Platform
  // without one, such as an orphan of a failed sign-up, gets the same error as a wrong password, so
  // that no answer says whether an account exists (AUTH-1 and AUTH-2).
  describe('when the API does not know the account', () => {
    it('signs out, and gives the neutral error of wrong credentials', async () => {
      const page = await signedOutPage(answers.error(401, 'ACCOUNT_NOT_FOUND'));

      const outcome = await signInToAccount(page, CREDENTIALS);

      expect(outcome).toEqual({ signedIn: false, errorId: 'sesion.iniciar.error' });
      expect(page.identity.auth.signOut).toHaveBeenCalledOnce();
      expect(page.session.state()).toEqual({ status: 'signed-out' });
      expect(page.reportError).not.toHaveBeenCalled();
    });
  });

  // A sign-in is whole or not at all: the sign-in screen never stays with half a session.
  describe('when the API fails otherwise', () => {
    it.each([
      [
        'Identity Platform did not answer the API',
        answers.error(503, 'IDENTITY_PROVIDER_UNAVAILABLE'),
      ],
      ['the API refused the brand-new token', answers.error(401, 'IDENTITY_TOKEN_REVOKED')],
      ['the API failed without a code', answers.nest500],
    ])('signs out, and says that something failed on our side, when %s', async (_case, answer) => {
      const page = await signedOutPage(answer);

      await expect(signInToAccount(page, CREDENTIALS)).resolves.toEqual({
        signedIn: false,
        errorId: 'comun.error_servidor',
      });
      expect(page.session.state()).toEqual({ status: 'signed-out' });
      expect(page.reportError).not.toHaveBeenCalled();
    });

    it('signs out, and says that there is no connection, when the request never arrives', async () => {
      const page = await signedOutPage(answers.offline);

      await expect(signInToAccount(page, CREDENTIALS)).resolves.toEqual({
        signedIn: false,
        errorId: 'comun.sin_conexion',
      });
      expect(page.session.state()).toEqual({ status: 'signed-out' });
    });

    it('signs out, and says that there is no connection, when the SDK cannot give the token', async () => {
      const page = await signedOutPage();
      const person = fakeUser();
      person.getIdToken.mockRejectedValueOnce(new Error('auth/network-request-failed'));
      page.identity.auth.signIn.mockResolvedValueOnce(person);

      await expect(signInToAccount(page, CREDENTIALS)).resolves.toEqual({
        signedIn: false,
        errorId: 'comun.sin_conexion',
      });
      expect(page.fetch).not.toHaveBeenCalled();
    });

    it.each([
      ['a body outside the contract', () => Promise.resolve(Response.json({ alias: 'demo' }))],
      [
        'a body that is not JSON',
        () => Promise.resolve(new Response('<html></html>', { status: 200 })),
      ],
    ])('signs out, and reports a success with %s, a bug', async (_case, answer) => {
      const page = await signedOutPage(answer);

      await expect(signInToAccount(page, CREDENTIALS)).resolves.toEqual({
        signedIn: false,
        errorId: 'comun.error_servidor',
      });
      expect(page.session.state()).toEqual({ status: 'signed-out' });
      expect(page.reportError).toHaveBeenCalledOnce();
      expect(page.reportError.mock.calls[0]?.[0].code).toBe(CODES.API_CONTRACT_MISMATCH);
      expect(page.reportError.mock.calls[0]?.[0].cause).toBeUndefined();
    });

    it('says that something failed on our side, and reports it, when it cannot sign out', async () => {
      const page = await signedOutPage(answers.error(401, 'ACCOUNT_NOT_FOUND'));
      page.identity.auth.signOut.mockRejectedValueOnce(
        new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED),
      );

      await expect(signInToAccount(page, CREDENTIALS)).resolves.toEqual({
        signedIn: false,
        errorId: 'comun.error_servidor',
      });
      expect(page.reportError).toHaveBeenCalledOnce();
      expect(page.reportError.mock.calls[0]?.[0].code).toBe(CODES.IDENTITY_SIGN_OUT_FAILED);
    });
  });
});
