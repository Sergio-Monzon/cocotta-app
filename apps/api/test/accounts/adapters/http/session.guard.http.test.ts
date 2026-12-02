import { apiErrorSchema } from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, describe, expect, it } from 'vitest';

import { CODES } from '../../../../src/shared/errors/codes.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../../support/fakes.js';
import { ProbeController } from '../../../support/probe.controller.js';
import { testingAppModule } from '../../../support/testing-app.js';

const ANA = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
const BEA = '0b9d2c4e-1f3a-4d5b-8c6e-7a9f0e1d2c3b';
const STRANGER = '2c4e6a8b-0d1f-4e3a-9b5c-7d9e1f3a5b7c';

const TOKENS = {
  'ana-verified': identityOf(ANA, true),
  'ana-unverified': identityOf(ANA, false),
  'bea-verified': identityOf(BEA, true),
  'stranger-verified': identityOf(STRANGER, true),
  // A session of Ana that was revoked since this token was issued, as a sign-out of every device
  // or a password reset do (ADR-0011): only a verification with `checkRevoked` sees it.
  'ana-revoked-session': { revokedSession: identityOf(ANA, true) },
  expired: { fails: CODES.IDENTITY_TOKEN_EXPIRED },
  revoked: { fails: CODES.IDENTITY_TOKEN_REVOKED },
  unavailable: { fails: CODES.IDENTITY_PROVIDER_UNAVAILABLE },
  failed: { fails: CODES.IDENTITY_PROVIDER_FAILED },
};

// Through the real Fastify adapter, with `inject`, and the real guard and filter of `AppModule`. The
// identity provider and the accounts table are stand-ins: the integration tests use the real ones.
describe('The global guard', () => {
  let app: NestFastifyApplication | undefined;
  let identity: ReturnType<typeof fakeIdentity>;
  let accounts: ReturnType<typeof fakeAccounts>;

  async function start(): Promise<NestFastifyApplication> {
    identity = fakeIdentity(TOKENS);
    accounts = fakeAccounts([ANA, BEA]);
    const moduleRef = await testingAppModule({
      identity,
      accounts,
      controllers: [ProbeController],
    }).compile();
    const created = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    app = created;
    await created.init();
    await created.getHttpAdapter().getInstance().ready();
    return created;
  }

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function get(url: string, authorization?: string) {
    const started = app ?? (await start());
    return started.inject({
      method: 'GET',
      url,
      headers: authorization === undefined ? {} : { authorization },
    });
  }

  /** The body of an error of the guard: its status and its code, and nothing else. */
  function expectRefusal(
    response: Awaited<ReturnType<typeof get>>,
    statusCode: number,
    code: string,
  ): void {
    expect(response.statusCode).toBe(statusCode);
    expect(response.json()).toEqual({ statusCode, code });
    expect(apiErrorSchema.safeParse(response.json()).success).toBe(true);
  }

  describe('on a route with no decorator', () => {
    it('lets a verified account through, and gives the route that account', async () => {
      const response = await get('/probe/verified', 'Bearer ana-verified');

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        id: ANA,
        emailVerified: true,
        signedInAt: '2026-11-30T09:00:00.000Z',
      });
    });

    // The account comes from the token, so another token is another account.
    it('gives each token its own account', async () => {
      const ana = await get('/probe/verified', 'Bearer ana-verified');
      const bea = await get('/probe/verified', 'Bearer bea-verified');

      expect(ana.json()).toMatchObject({ id: ANA });
      expect(bea.json()).toMatchObject({ id: BEA });
    });

    it('answers 401 without an Authorization header, before asking the provider', async () => {
      const response = await get('/probe/verified');

      expectRefusal(response, 401, CODES.AUTHORIZATION_MISSING);
      expect(identity.verifyIdToken).not.toHaveBeenCalled();
    });

    it.each([
      ['an empty value', ''],
      ['the scheme alone', 'Bearer'],
      ['another scheme', 'Basic ana-verified'],
      ['two spaces', 'Bearer  ana-verified'],
      ['a space inside the token', 'Bearer ana verified'],
    ])('answers 401 to %s, before asking the provider', async (_name, header) => {
      const response = await get('/probe/verified', header);

      expectRefusal(response, 401, CODES.AUTHORIZATION_MALFORMED);
      expect(identity.verifyIdToken).not.toHaveBeenCalled();
    });

    it.each([
      ['a token that the provider does not accept', 'Bearer forged', CODES.IDENTITY_TOKEN_INVALID],
      ['an expired token', 'Bearer expired', CODES.IDENTITY_TOKEN_EXPIRED],
      ['the token of a session that ended', 'Bearer revoked', CODES.IDENTITY_TOKEN_REVOKED],
    ])('answers 401 to %s', async (_name, header, code) => {
      expectRefusal(await get('/probe/verified', header), 401, code);
      expect(accounts.exists).not.toHaveBeenCalled();
    });

    it('answers 401 to a valid token whose uid has no account here', async () => {
      const response = await get('/probe/verified', 'Bearer stranger-verified');

      expectRefusal(response, 401, CODES.ACCOUNT_NOT_FOUND);
      expect(accounts.exists).toHaveBeenCalledWith(STRANGER);
      expect(response.body).not.toContain(STRANGER);
    });

    // D-PASSWORD: without a verified email, the account only sees the screen that asks for it.
    it('answers 403 to an account whose email is not verified yet', async () => {
      expectRefusal(
        await get('/probe/verified', 'Bearer ana-unverified'),
        403,
        CODES.EMAIL_NOT_VERIFIED,
      );
    });

    // A 503 for the person, and a report for us: nothing is wrong with the request.
    it('answers 503 when the provider does not answer', async () => {
      expectRefusal(
        await get('/probe/verified', 'Bearer unavailable'),
        503,
        CODES.IDENTITY_PROVIDER_UNAVAILABLE,
      );
    });

    it('answers 500, with no code, to anything else that goes wrong', async () => {
      const response = await get('/probe/verified', 'Bearer failed');

      expect(response.statusCode).toBe(500);
      expect(response.json()).toEqual({ statusCode: 500, message: 'Internal server error' });
    });

    it('answers 500 when the accounts table fails', async () => {
      await start();
      accounts.exists.mockRejectedValue(new Error('Connection terminated unexpectedly'));

      const response = await get('/probe/verified', 'Bearer ana-verified');

      expect(response.statusCode).toBe(500);
      expect(response.body).not.toContain('Connection');
    });

    // Fastify answers HEAD with the handler of GET, so the guard is there too.
    it('also guards the HEAD that Fastify adds to a GET', async () => {
      const started = await start();

      const response = await started.inject({ method: 'HEAD', url: '/probe/verified' });

      expect(response.statusCode).toBe(401);
    });
  });

  describe('on a route marked @AllowUnverifiedEmail()', () => {
    it('lets an account through whose email is not verified yet', async () => {
      const response = await get('/probe/signed-in', 'Bearer ana-unverified');

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ id: ANA, emailVerified: false });
    });

    it('still asks for a session and for its account', async () => {
      expectRefusal(await get('/probe/signed-in'), 401, CODES.AUTHORIZATION_MISSING);
      expectRefusal(
        await get('/probe/signed-in', 'Bearer stranger-verified'),
        401,
        CODES.ACCOUNT_NOT_FOUND,
      );
    });
  });

  // D-FRESHSESSION: what changing the alias and deleting the account ask for, neither of which can
  // be undone (ADR-0011, ADR-0013).
  describe('on a route marked @RequireFreshSession()', () => {
    it('asks Identity Platform whether the session was revoked, and lets a live one through', async () => {
      const response = await get('/probe/fresh-session', 'Bearer ana-verified');

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ id: ANA, emailVerified: true });
      expect(identity.verifyIdToken).toHaveBeenCalledExactlyOnceWith('ana-verified', {
        checkRevoked: true,
      });
    });

    it('answers 401 to a session revoked since its token was issued', async () => {
      const response = await get('/probe/fresh-session', 'Bearer ana-revoked-session');

      expectRefusal(response, 401, CODES.IDENTITY_TOKEN_REVOKED);
      expect(accounts.exists).not.toHaveBeenCalled();
    });

    // Every other route takes the same token for up to the hour that it lasts: asking costs a
    // request to Identity Platform each time (ADR-0011).
    it('is the only kind of route that asks, so the same token passes elsewhere', async () => {
      for (const route of ['/probe/verified', '/probe/signed-in']) {
        expect((await get(route, 'Bearer ana-revoked-session')).statusCode).toBe(200);
      }
      expect(identity.verifyIdToken.mock.calls).toEqual([
        ['ana-revoked-session', { checkRevoked: false }],
        ['ana-revoked-session', { checkRevoked: false }],
      ]);
    });

    it('still asks for a session, its account and a verified email', async () => {
      expectRefusal(await get('/probe/fresh-session'), 401, CODES.AUTHORIZATION_MISSING);
      expectRefusal(
        await get('/probe/fresh-session', 'Bearer stranger-verified'),
        401,
        CODES.ACCOUNT_NOT_FOUND,
      );
      expectRefusal(
        await get('/probe/fresh-session', 'Bearer ana-unverified'),
        403,
        CODES.EMAIL_NOT_VERIFIED,
      );
    });

    it('answers 503 when the provider does not answer', async () => {
      expectRefusal(
        await get('/probe/fresh-session', 'Bearer unavailable'),
        503,
        CODES.IDENTITY_PROVIDER_UNAVAILABLE,
      );
    });
  });

  describe('on a route marked @Public()', () => {
    it('lets anyone through, without looking at the header', async () => {
      const without = await get('/probe/public');
      const forged = await get('/probe/public', 'Bearer forged');
      const malformed = await get('/probe/public', 'Basic whatever');

      for (const response of [without, forged, malformed]) {
        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({ ok: true });
      }
      expect(identity.verifyIdToken).not.toHaveBeenCalled();
    });

    // A mistake in the code, so a 500, never a route that runs with nobody.
    it('has no account to give, and answers 500 if a route asks for one', async () => {
      const response = await get('/probe/public-with-account', 'Bearer ana-verified');

      expect(response.statusCode).toBe(500);
    });
  });
});
