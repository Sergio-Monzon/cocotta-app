import { afterEach, describe, expect, it, vi } from 'vitest';

import { saveOnboardingAnswer } from '../../../src/features/onboarding/onboarding';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';
import { createSession } from '../../../src/shared/session/session';
import { fakeIdentity, fakeUser, SENTINEL_TOKEN, settle } from '../../shared/session/fake-identity';

const API = 'http://api.test';

/** The account after the change, as `PATCH /me` gives it (ADR-0011). */
const SAVED = {
  alias: 'nueva',
  emailVerified: true,
  timeZone: 'Europe/Madrid',
  pendingTimeZone: null,
  onboardingAnswer: 'diario',
  aliasChange: { allowed: false, firstAllowedOn: '2027-01-03' },
  accessibility: null,
  avatar: { kind: 'initial' },
};

const answers = {
  saved: () => Promise.resolve(Response.json(SAVED)),
  error: (status: number, code: string) => () =>
    Promise.resolve(Response.json({ statusCode: status, code }, { status })),
  notJson: () => Promise.resolve(new Response('<html>', { status: 200 })),
  outsideTheContract: () => Promise.resolve(Response.json({ alias: 'nueva' })),
  offline: () => Promise.reject(new TypeError('Failed to fetch')),
};

/** The page as 17a finds it: a person signed in with the email verified, and the API client. */
async function verifiedPage(answer: () => Promise<Response> = answers.saved) {
  const fetch = vi.fn<(request: Request) => Promise<Response>>(answer);
  vi.stubGlobal('fetch', fetch);
  const identity = fakeIdentity();
  const reportError = vi.fn<ReportHandledError>();
  const session = createSession(() => Promise.resolve(identity.auth), reportError);
  session.follow();
  await settle();
  identity.emit(fakeUser({ emailVerified: true }));
  const client = createApiClient(API, session);
  return { fetch, session, client, reportError };
}

/** The one error reported, which must be a code and nothing else. */
function reportedCode(reportError: ReturnType<typeof vi.fn<ReportHandledError>>): string {
  expect(reportError).toHaveBeenCalledOnce();
  const [error] = reportError.mock.calls[0] ?? [];
  expect(error).toBeInstanceOf(CodedError);
  expect(error?.cause).toBeUndefined();
  return error?.message ?? '';
}

// G2 § 4, 17b: «Continuar» saves the answer with `PATCH /me` (D-ONBOARDING, ADR-0011).
describe('saveOnboardingAnswer', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('saves the answer with `PATCH /me`, signed with the token of the session', async () => {
    const page = await verifiedPage();

    await expect(saveOnboardingAnswer(page, 'diario')).resolves.toEqual({ saved: true });

    expect(page.fetch).toHaveBeenCalledOnce();
    const [request] = page.fetch.mock.calls[0] ?? [];
    expect(request?.method).toBe('PATCH');
    expect(request?.url).toBe(`${API}/me`);
    expect(request?.headers.get('authorization')).toBe(`Bearer ${SENTINEL_TOKEN}`);
    await expect(request?.json()).resolves.toEqual({ onboardingAnswer: 'diario' });
    expect(page.reportError).not.toHaveBeenCalled();
  });

  it('sends only the answer, and never the zone', async () => {
    const page = await verifiedPage();

    await saveOnboardingAnswer(page, 'gusto');

    const [request] = page.fetch.mock.calls[0] ?? [];
    await expect(request?.json()).resolves.toEqual({ onboardingAnswer: 'gusto' });
  });

  it('says that there is no connection when the API never answers, and reports nothing', async () => {
    const page = await verifiedPage(answers.offline);

    await expect(saveOnboardingAnswer(page, 'diario')).resolves.toEqual({
      saved: false,
      errorId: 'comun.sin_conexion',
    });
    expect(page.reportError).not.toHaveBeenCalled();
  });

  it.each([
    [400, 'REQUEST_BODY_INVALID'],
    [403, 'EMAIL_NOT_VERIFIED'],
    [500, 'INTERNAL_ERROR'],
    [503, 'IDENTITY_UNAVAILABLE'],
  ])(
    'says that something failed on our side to a %i, and reports nothing',
    async (status, code) => {
      const page = await verifiedPage(answers.error(status, code));

      await expect(saveOnboardingAnswer(page, 'diario')).resolves.toEqual({
        saved: false,
        errorId: 'comun.error_servidor',
      });
      expect(page.reportError).not.toHaveBeenCalled();
    },
  );

  // ADR-0011: a 401 to a request with a session ends it, and c15 takes the place of 17a.
  it('marks the session expired when the API refuses it, for c15', async () => {
    const page = await verifiedPage(answers.error(401, 'ACCOUNT_NOT_FOUND'));

    await expect(saveOnboardingAnswer(page, 'diario')).resolves.toEqual({
      saved: false,
      errorId: 'comun.error_servidor',
    });
    expect(page.session.state()).toMatchObject({ status: 'signed-in', expired: true });
  });

  it.each([
    ['a body that is not JSON', answers.notJson],
    ['an account outside the contract', answers.outsideTheContract],
  ])('reports %s as a mismatch of the contract', async (_, answer) => {
    const page = await verifiedPage(answer);

    await expect(saveOnboardingAnswer(page, 'diario')).resolves.toEqual({
      saved: false,
      errorId: 'comun.error_servidor',
    });
    expect(reportedCode(page.reportError)).toBe(CODES.API_CONTRACT_MISMATCH);
  });
});
