import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  checkVerification,
  resendVerification,
} from '../../../src/features/verify-email/verify-email';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { FAKE_EMAIL, fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';

const API = 'http://api.test';

/**
 * The account, as `GET /me` gives it (ADR-0011): with the question of onboarding answered, unless
 * the test says otherwise.
 */
function account(emailVerified: boolean, onboardingAnswer: 'gusto' | null = 'gusto') {
  return {
    alias: 'nueva',
    emailVerified,
    timeZone: 'Europe/Madrid',
    pendingTimeZone: null,
    onboardingAnswer,
    aliasChange: { allowed: false, firstAllowedOn: '2027-01-03' },
    accessibility: null,
    avatar: { kind: 'initial' },
  };
}

const answers = {
  account:
    (emailVerified: boolean, onboardingAnswer: 'gusto' | null = 'gusto') =>
    () =>
      Promise.resolve(Response.json(account(emailVerified, onboardingAnswer))),
  error: (status: number, code: string) => () =>
    Promise.resolve(Response.json({ statusCode: status, code }, { status })),
  notJson: () => Promise.resolve(new Response('<html>', { status: 200 })),
  outsideTheContract: () => Promise.resolve(Response.json({ alias: 'nueva' })),
  offline: () => Promise.reject(new TypeError('Failed to fetch')),
};

/**
 * The page as c7 finds it: a session that follows the SDK, with a person whose email is not
 * verified, and the API client that signs its requests with their token.
 */
async function unverifiedPage(answer: () => Promise<Response> = answers.account(false)) {
  const fetch = vi.fn<(request: Request) => Promise<Response>>(answer);
  vi.stubGlobal('fetch', fetch);
  const identity = fakeIdentity();
  const reportError = vi.fn<ReportHandledError>();
  const session = createSession(() => Promise.resolve(identity.auth), reportError);
  session.follow();
  await settle();
  const person = fakeUser({ emailVerified: false });
  identity.emit(person);
  const client = createApiClient(API, session);
  return { fetch, identity, person, session, client, reportError };
}

/** Everything that the page reported, as text. */
function reported(reportError: ReturnType<typeof vi.fn<ReportHandledError>>): string {
  return reportError.mock.calls
    .map(([error]) => JSON.stringify(error, Object.getOwnPropertyNames(error)))
    .join('\n');
}

// G2 § 15, c7: «Reenviar el correo» asks Identity Platform for another email (D-PASSWORD).
describe('resendVerification', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends another email, and says so', async () => {
    const page = await unverifiedPage();

    await expect(resendVerification(page)).resolves.toBe('verificar.reenviado');
    expect(page.identity.auth.sendEmailVerification).toHaveBeenCalledOnce();
  });

  it.each([
    [CODES.IDENTITY_VERIFICATION_THROTTLED, 'verificar.demasiados'],
    [CODES.IDENTITY_NETWORK_FAILED, 'comun.sin_conexion'],
    [CODES.IDENTITY_SDK_UNAVAILABLE, 'comun.sin_conexion'],
    [CODES.IDENTITY_SESSION_ENDED, 'comun.error_servidor'],
  ])('gives %s its text, and reports nothing', async (code, text) => {
    const page = await unverifiedPage();
    page.identity.auth.sendEmailVerification.mockRejectedValueOnce(new CodedError(code));

    await expect(resendVerification(page)).resolves.toBe(text);
    expect(page.reportError).not.toHaveBeenCalled();
  });

  it.each([
    new CodedError(CODES.IDENTITY_VERIFICATION_FAILED),
    new Error(`Firebase: ${FAKE_EMAIL}`),
  ])('reports any other failure with its code alone, and never the email (%#)', async (failure) => {
    const page = await unverifiedPage();
    page.identity.auth.sendEmailVerification.mockRejectedValueOnce(failure);

    await expect(resendVerification(page)).resolves.toBe('comun.error_servidor');
    expect(page.reportError).toHaveBeenCalledOnce();
    expect(page.reportError.mock.calls[0]?.[0]).toMatchObject({
      code: CODES.IDENTITY_VERIFICATION_FAILED,
    });
    expect(reported(page.reportError)).not.toContain(FAKE_EMAIL);
  });
});

// G2 § 15, c7: «Ya lo verifiqué» reads the person again with a new ID token (ADR-0011), and asks
// the API for the account with that token. The email is verified only if both say so (D-PASSWORD).
describe('checkVerification', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads the person again, asks the API, and is verified once both say so', async () => {
    const page = await unverifiedPage(answers.account(true));
    page.person.emailVerified = true;

    await expect(checkVerification(page)).resolves.toEqual({ verified: true, onboarded: true });
    expect(page.identity.auth.refreshUser).toHaveBeenCalledOnce();
    expect(page.fetch).toHaveBeenCalledOnce();
    expect(page.fetch.mock.calls[0]?.[0].url).toBe(`${API}/me`);
  });

  // D-ONBOARDING: c7 then sends to 17a an account whose question has no answer yet.
  it('says whether the question of onboarding has its answer, as the API says', async () => {
    const page = await unverifiedPage(answers.account(true, null));
    page.person.emailVerified = true;

    await expect(checkVerification(page)).resolves.toEqual({ verified: true, onboarded: false });
  });

  // The API reads the account of a token: the new one, taken after the person was read again.
  it('asks the API only after it has read the person again', async () => {
    const page = await unverifiedPage(answers.account(true));
    page.identity.auth.refreshUser.mockImplementationOnce(() => {
      expect(page.fetch).not.toHaveBeenCalled();
      page.person.emailVerified = true;
      return Promise.resolve(page.person);
    });

    await expect(checkVerification(page)).resolves.toEqual({ verified: true, onboarded: true });
  });

  it('is pending while Identity Platform says that the email is not verified', async () => {
    const page = await unverifiedPage(answers.account(false));

    await expect(checkVerification(page)).resolves.toEqual({
      verified: false,
      messageId: 'verificar.pendiente',
      sessionVerified: false,
    });
  });

  // c7 holds its route while the SDK says verified and the API has not confirmed it, so the outcome
  // says what the SDK read.
  it('is pending while the API says so, even if the SDK says that it is verified', async () => {
    const page = await unverifiedPage(answers.account(false));
    page.person.emailVerified = true;

    await expect(checkVerification(page)).resolves.toEqual({
      verified: false,
      messageId: 'verificar.pendiente',
      sessionVerified: true,
    });
  });

  // A refused session (401, as for an account deleted here) is marked expired by the API client,
  // and c15 takes the place of c7; the other answers have no text of their own on c7.
  it.each([
    ['a 401', answers.error(401, 'ACCOUNT_NOT_FOUND')],
    ['a 503', answers.error(503, 'IDENTITY_PROVIDER_UNAVAILABLE')],
  ])('gives the error of our side to %s, and reports nothing', async (_name, answer) => {
    const page = await unverifiedPage(answer);

    await expect(checkVerification(page)).resolves.toEqual({
      verified: false,
      messageId: 'comun.error_servidor',
      sessionVerified: false,
    });
    expect(page.reportError).not.toHaveBeenCalled();
  });

  it('marks the session expired when the API refuses it, for c15', async () => {
    const page = await unverifiedPage(answers.error(401, 'ACCOUNT_NOT_FOUND'));

    await checkVerification(page);

    expect(page.session.state()).toMatchObject({ status: 'signed-in', expired: true });
  });

  it('says that there is no connection when the API never answers', async () => {
    const page = await unverifiedPage(answers.offline);

    await expect(checkVerification(page)).resolves.toEqual({
      verified: false,
      messageId: 'comun.sin_conexion',
      sessionVerified: false,
    });
  });

  it('says what the SDK read when the API never answers', async () => {
    const page = await unverifiedPage(answers.offline);
    page.person.emailVerified = true;

    await expect(checkVerification(page)).resolves.toMatchObject({ sessionVerified: true });
  });

  it.each([
    ['a body that is not JSON', answers.notJson],
    ['an account outside the contract', answers.outsideTheContract],
  ])('reports %s as a bug of the contract', async (_name, answer) => {
    const page = await unverifiedPage(answer);

    await expect(checkVerification(page)).resolves.toEqual({
      verified: false,
      messageId: 'comun.error_servidor',
      sessionVerified: false,
    });
    expect(page.reportError).toHaveBeenCalledOnce();
    expect(page.reportError.mock.calls[0]?.[0]).toMatchObject({
      code: CODES.API_CONTRACT_MISMATCH,
    });
  });

  // The throttle of Identity Platform is about emails: on «Ya lo verifiqué» it has no text of its
  // own. A session that ended elsewhere signs out, and the guard takes the person to c1.
  it.each([
    [CODES.IDENTITY_NETWORK_FAILED, 'comun.sin_conexion'],
    [CODES.IDENTITY_VERIFICATION_THROTTLED, 'comun.error_servidor'],
    [CODES.IDENTITY_SESSION_ENDED, 'comun.error_servidor'],
  ])(
    'gives %s of the SDK its text, asks the API nothing and reports nothing',
    async (code, text) => {
      const page = await unverifiedPage();
      page.identity.auth.refreshUser.mockRejectedValueOnce(new CodedError(code));

      await expect(checkVerification(page)).resolves.toStrictEqual({
        verified: false,
        messageId: text,
      });
      expect(page.fetch).not.toHaveBeenCalled();
      expect(page.reportError).not.toHaveBeenCalled();
    },
  );

  it('reports any other failure of the SDK with its code alone', async () => {
    const page = await unverifiedPage();
    page.identity.auth.refreshUser.mockRejectedValueOnce(
      new CodedError(CODES.IDENTITY_VERIFICATION_FAILED),
    );

    await expect(checkVerification(page)).resolves.toEqual({
      verified: false,
      messageId: 'comun.error_servidor',
    });
    expect(page.reportError.mock.calls[0]?.[0]).toMatchObject({
      code: CODES.IDENTITY_VERIFICATION_FAILED,
    });
    expect(reported(page.reportError)).not.toContain(FAKE_EMAIL);
  });
});
