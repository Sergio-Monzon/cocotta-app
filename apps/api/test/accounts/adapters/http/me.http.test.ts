import { apiErrorSchema, meResponseSchema } from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type {
  AccountSettings,
  AccountSettingsStore,
} from '../../../../src/accounts/application/ports/account-settings-store.js';
import { CLOCK } from '../../../../src/shared/clock/clock.js';
import { CodedError } from '../../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../../src/shared/errors/codes.js';
import {
  fakeAccountSettingsStore,
  keyOf,
  settingsOf,
} from '../../../support/account-settings-fakes.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../../support/fakes.js';
import { recordingLogger } from '../../../support/recording-logger.js';
import { fixedClock } from '../../../support/sign-up-fakes.js';
import { testingAppModule } from '../../../support/testing-app.js';

// `GET /me` and `PATCH /me`, through the real Fastify adapter, with `inject`, and the real guard,
// filter, controller and use cases of `AppModule`. Identity Platform and the tables are stand-ins:
// the integration tests use the real ones, against the Auth emulator and Postgres.

const ANA = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
const BEA = '0b9d2c4e-1f3a-4d5b-8c6e-7a9f0e1d2c3b';

// 2026-12-02 at 11:00 in Madrid.
const NOW = new Date('2026-12-02T10:00:00Z');

// The four choices of ACC-1, as the settings sheet saves them all at once (D-ACCSYNC).
const DARK_AND_LARGE = {
  theme: 'dark',
  contrast: 'more',
  motion: 'reduce',
  textScale: 1.5,
} as const;
const LIGHT = { theme: 'light', contrast: 'normal', motion: 'full', textScale: 2 } as const;

const TOKENS = {
  'ana-verified': identityOf(ANA, true),
  'ana-unverified': identityOf(ANA, false),
  'bea-verified': identityOf(BEA, true),
  // Revoked since it was issued: only a verification with `checkRevoked` sees it (ADR-0011).
  'ana-revoked-session': { revokedSession: identityOf(ANA, true) },
  // Signed in a minute before the clock: recent enough to delete the account (D-DELETERECENT).
  'ana-just-signed-in': { ...identityOf(ANA, true), signedInAt: new Date('2026-12-02T09:59:00Z') },
  'ana-revoked-just-signed-in': {
    revokedSession: { ...identityOf(ANA, true), signedInAt: new Date('2026-12-02T09:59:00Z') },
  },
};

describe('/me, the account of the session', () => {
  let app: NestFastifyApplication | undefined;
  let identity: ReturnType<typeof fakeIdentity>;
  const logs: string[] = [];

  beforeEach(() => {
    logs.length = 0;
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function start(
    accounts: Record<string, AccountSettings> = {
      [ANA]: settingsOf('ana_cocina'),
      [BEA]: settingsOf('bea_horno', { onboardingAnswer: 'gusto' }),
    },
    /** Changes the store that the app gets, to make one of its steps fail. */
    storeOf = (store: AccountSettingsStore) => store,
  ) {
    const tables = fakeAccountSettingsStore(accounts);
    identity = fakeIdentity(TOKENS);
    const moduleRef = await testingAppModule({
      identity,
      accounts: fakeAccounts([ANA, BEA]),
      accountSettings: storeOf(tables.store),
    })
      .overrideProvider(CLOCK)
      .useValue(fixedClock(NOW))
      .compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: recordingLogger(logs),
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    logs.length = 0;
    return { app, tables };
  }

  async function send(
    method: 'GET' | 'PATCH' | 'DELETE',
    token: string,
    payload?: unknown,
    url = '/me',
  ) {
    const started = app ?? (await start()).app;
    return started.inject({
      method,
      url,
      headers: { authorization: `Bearer ${token}` },
      ...(payload === undefined ? {} : { payload: payload as object }),
    });
  }

  function expectRefusal(
    response: Awaited<ReturnType<typeof send>>,
    statusCode: number,
    code: string,
  ): void {
    expect(response.statusCode).toBe(statusCode);
    expect(response.json()).toEqual({ statusCode, code });
    expect(apiErrorSchema.safeParse(response.json()).success).toBe(true);
  }

  describe('GET /me', () => {
    it('answers the account of the token, as the contract describes it', async () => {
      const response = await send('GET', 'ana-verified');

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        alias: 'ana_cocina',
        emailVerified: true,
        timeZone: 'Europe/Madrid',
        pendingTimeZone: null,
        onboardingAnswer: null,
        aliasChange: { allowed: false, firstAllowedOn: '2026-12-30' },
        // D-ACCSYNC: none until the first sign-in takes those of the device.
        accessibility: null,
        avatar: { kind: 'initial' },
      });
      expect(meResponseSchema.safeParse(response.json()).success).toBe(true);
    });

    // D-ACCSYNCAPI: in the same read that the sign-in already makes.
    it('answers the choices of ACC-1 that the account keeps', async () => {
      await start({ [ANA]: settingsOf('ana_cocina', { accessibility: DARK_AND_LARGE }) });

      const response = await send('GET', 'ana-verified');

      expect(response.json()).toMatchObject({ alias: 'ana_cocina', accessibility: DARK_AND_LARGE });
      expect(meResponseSchema.safeParse(response.json()).success).toBe(true);
    });

    // D-PASSWORD: it tells the web that the email is not verified yet, so that it shows c7.
    it('answers an account whose email is not verified yet', async () => {
      const response = await send('GET', 'ana-unverified');

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ alias: 'ana_cocina', emailVerified: false });
    });

    it('gives each token its own account, and nothing that names it', async () => {
      const ana = await send('GET', 'ana-verified');
      const bea = await send('GET', 'bea-verified');

      expect(ana.json()).toMatchObject({ alias: 'ana_cocina', onboardingAnswer: null });
      expect(bea.json()).toMatchObject({ alias: 'bea_horno', onboardingAnswer: 'gusto' });
      for (const response of [ana, bea]) {
        expect(response.body).not.toContain(ANA);
        expect(response.body).not.toContain(BEA);
      }
    });

    it('answers 401 when the row of the account is gone after the guard', async () => {
      await start({});

      expectRefusal(await send('GET', 'ana-verified'), 401, CODES.ACCOUNT_NOT_FOUND);
    });
  });

  describe('PATCH /me', () => {
    it('schedules the zone for the next local day, and answers the account', async () => {
      const { tables } = await start();

      const response = await send('PATCH', 'ana-verified', { timeZone: 'America/Mexico_City' });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        timeZone: 'Europe/Madrid',
        pendingTimeZone: { timeZone: 'America/Mexico_City', startsOn: '2026-12-03' },
      });
      expect(meResponseSchema.safeParse(response.json()).success).toBe(true);
      expect(tables.account(ANA)?.timeZone.pending?.timeZone).toBe('America/Mexico_City');
    });

    it('saves the answer of 17a, and changes nothing of another account', async () => {
      const { tables } = await start();

      const response = await send('PATCH', 'ana-verified', { onboardingAnswer: 'diario' });

      expect(response.json()).toMatchObject({ alias: 'ana_cocina', onboardingAnswer: 'diario' });
      expect(tables.account(BEA)).toEqual(settingsOf('bea_horno', { onboardingAnswer: 'gusto' }));
    });

    // D-ACCSYNCAPI: the four choices travel whole, and only they change.
    it('saves the choices of ACC-1, and leaves the zone and the answer of 17a as they were', async () => {
      const { tables } = await start();

      const response = await send('PATCH', 'ana-verified', { accessibility: DARK_AND_LARGE });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        accessibility: DARK_AND_LARGE,
        timeZone: 'Europe/Madrid',
        pendingTimeZone: null,
        onboardingAnswer: null,
      });
      expect(meResponseSchema.safeParse(response.json()).success).toBe(true);
      expect(tables.account(ANA)).toEqual(
        settingsOf('ana_cocina', { accessibility: DARK_AND_LARGE }),
      );
      expect(tables.account(BEA)).toEqual(settingsOf('bea_horno', { onboardingAnswer: 'gusto' }));
    });

    // D-ACCSYNC: the last change wins.
    it('replaces the choices of ACC-1 with those of the next change', async () => {
      const { tables } = await start();

      await send('PATCH', 'ana-verified', { accessibility: DARK_AND_LARGE });
      const response = await send('PATCH', 'ana-verified', { accessibility: LIGHT });

      expect(response.json()).toMatchObject({ accessibility: LIGHT });
      expect(tables.account(ANA)?.accessibility).toEqual(LIGHT);
    });

    it('changes the answer of 17a, and leaves the choices of ACC-1 as they were', async () => {
      const { tables } = await start({
        [ANA]: settingsOf('ana_cocina', { accessibility: DARK_AND_LARGE }),
      });

      const response = await send('PATCH', 'ana-verified', { onboardingAnswer: 'gusto' });

      expect(response.json()).toMatchObject({
        onboardingAnswer: 'gusto',
        accessibility: DARK_AND_LARGE,
      });
      expect(tables.account(ANA)?.accessibility).toEqual(DARK_AND_LARGE);
    });

    it('answers the account as it is to an empty body, and writes nothing', async () => {
      const { tables } = await start();

      const response = await send('PATCH', 'ana-verified', {});

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ alias: 'ana_cocina' });
      expect(tables.steps).toEqual(['read']);
    });

    it('changes the image for one of our drawings, and leaves the rest as it was', async () => {
      const avatar = { kind: 'drawing', drawing: 'chef_hat' };

      const response = await send('PATCH', 'bea-verified', { avatar });

      expect(response.statusCode).toBe(200);
      expect(meResponseSchema.parse(response.json())).toMatchObject({
        alias: 'bea_horno',
        onboardingAnswer: 'gusto',
        avatar,
      });
    });

    it('answers 400 with its own code to a zone that is not IANA', async () => {
      const { tables } = await start();

      expectRefusal(
        await send('PATCH', 'ana-verified', { timeZone: '+01:00' }),
        400,
        CODES.TIME_ZONE_INVALID,
      );
      expect(tables.steps).toEqual([]);
    });

    // The account is always the session's: a body cannot name another one, nor change the alias,
    // which has its own route (D-FRESHSESSION).
    it.each([
      ['the id of another account', { id: BEA, onboardingAnswer: 'gusto' }],
      ['an alias', { alias: 'otro_alias' }],
      ['an answer that is not one of 17a', { onboardingAnswer: 'a veces' }],
      ['an answer that is null', { onboardingAnswer: null }],
      ['a zone that is not a text', { timeZone: 1 }],
      ['a list', [{ onboardingAnswer: 'gusto' }]],
      // D-ACCSYNCAPI: the four choices of ACC-1, whole, each one of those of the device.
      ['a theme that is not one of ACC-1', { accessibility: { ...LIGHT, theme: 'sepia' } }],
      ['a contrast that is not one of ACC-1', { accessibility: { ...LIGHT, contrast: 'high' } }],
      ['a motion that is not one of ACC-1', { accessibility: { ...LIGHT, motion: 'none' } }],
      ['a text size that is not one of ACC-1', { accessibility: { ...LIGHT, textScale: 3 } }],
      ['a text size written as a text', { accessibility: { ...LIGHT, textScale: '1.5' } }],
      ['only some of the choices of ACC-1', { accessibility: { theme: 'dark' } }],
      ['a field beyond the choices of ACC-1', { accessibility: { ...LIGHT, v: 1 } }],
      ['choices of ACC-1 that are null', { accessibility: null }],
      ['a drawing that is not one of ours', { avatar: { kind: 'drawing', drawing: 'pepper' } }],
      ['the photo of someone else', { avatar: { kind: 'photo', photo: 'https://a.example' } }],
      ['no image', { avatar: null }],
    ])('answers 400 to a body with %s, and changes nothing', async (_name, body) => {
      const { tables } = await start();

      expectRefusal(await send('PATCH', 'ana-verified', body), 400, CODES.REQUEST_BODY_INVALID);
      expect(tables.steps).toEqual([]);
      expect(tables.account(BEA)).toEqual(settingsOf('bea_horno', { onboardingAnswer: 'gusto' }));
    });

    // D-PASSWORD: only `GET /me` lets an unverified email through.
    it('answers 403 to an account whose email is not verified yet', async () => {
      const { tables } = await start();

      expectRefusal(
        await send('PATCH', 'ana-unverified', { onboardingAnswer: 'gusto' }),
        403,
        CODES.EMAIL_NOT_VERIFIED,
      );
      expect(tables.steps).toEqual([]);
    });
  });

  // ADR-0013 § 7, with D-FRESHSESSION: the old alias is retired for good, so the route asks
  // Identity Platform whether the session was revoked.
  describe('PATCH /me/alias', () => {
    // Ana changed hers on 1/10, so she can change it now; Bea's last change is too recent.
    const accounts = {
      [ANA]: settingsOf('ana_cocina', { aliasChangedAt: new Date('2026-10-01T09:00:00Z') }),
      [BEA]: settingsOf('bea_horno'),
    };

    function changeAlias(token: string, payload: unknown) {
      return send('PATCH', token, payload, '/me/alias');
    }

    it('asks whether the session was revoked, and answers the account with its new alias', async () => {
      const { tables } = await start(accounts);

      const response = await changeAlias('ana-verified', { alias: 'Ana.Horno' });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        alias: 'ana.horno',
        aliasChange: { allowed: false, firstAllowedOn: '2027-01-01' },
      });
      expect(meResponseSchema.safeParse(response.json()).success).toBe(true);
      expect(identity.verifyIdToken).toHaveBeenCalledExactlyOnceWith('ana-verified', {
        checkRevoked: true,
      });
      expect(tables.account(ANA)?.alias).toBe('ana.horno');
      expect(tables.account(BEA)).toEqual(accounts[BEA]);
    });

    it('answers 401 to a session revoked since its token was issued, and changes nothing', async () => {
      const { tables } = await start(accounts);

      expectRefusal(
        await changeAlias('ana-revoked-session', { alias: 'ana.horno' }),
        401,
        CODES.IDENTITY_TOKEN_REVOKED,
      );
      expect(tables.steps).toEqual([]);
    });

    it('answers 409 with its own code within the 30 days', async () => {
      await start(accounts);

      expectRefusal(
        await changeAlias('bea-verified', { alias: 'bea.cocina' }),
        409,
        CODES.ALIAS_CHANGE_TOO_SOON,
      );
    });

    it('answers 409 to an alias that is not available', async () => {
      await start(accounts);

      expectRefusal(
        await changeAlias('ana-verified', { alias: 'Bea_Horno' }),
        409,
        CODES.ALIAS_UNAVAILABLE,
      );
    });

    // D-READMEALIAS: the README account keeps its alias, whoever holds its password.
    it('answers 403 with its own code to the README account, and changes nothing', async () => {
      const readme = { ...accounts, [ANA]: settingsOf('demo', { protected: true }) };
      const { tables } = await start(readme);

      expectRefusal(
        await changeAlias('ana-verified', { alias: 'ana.horno' }),
        403,
        CODES.ACCOUNT_PROTECTED,
      );
      expect(tables.account(ANA)).toEqual(readme[ANA]);
      expect(tables.aliasKeys()).not.toContain('ana.horno');
    });

    it('still lets the README account change its zone and its answer of 17a', async () => {
      const { tables } = await start({
        ...accounts,
        [ANA]: settingsOf('demo', { protected: true }),
      });

      const response = await send('PATCH', 'ana-verified', { onboardingAnswer: 'diario' });

      expect(response.statusCode).toBe(200);
      expect(tables.account(ANA)?.onboardingAnswer).toBe('diario');
    });

    it('answers 400 with the code of the rule that the alias breaks', async () => {
      await start(accounts);

      expectRefusal(await changeAlias('ana-verified', { alias: 'an' }), 400, CODES.ALIAS_TOO_SHORT);
    });

    it.each([
      ['an alias that is not a text', { alias: ['ana.horno'] }],
      ['the id of an account', { alias: 'ana.horno', id: BEA }],
      ['no alias', {}],
    ])('answers 400 to a body with %s, and changes nothing', async (_name, body) => {
      const { tables } = await start(accounts);

      expectRefusal(await changeAlias('ana-verified', body), 400, CODES.REQUEST_BODY_INVALID);
      expect(tables.steps).toEqual([]);
    });

    it('answers 403 to an account whose email is not verified yet', async () => {
      await start(accounts);

      expectRefusal(
        await changeAlias('ana-unverified', { alias: 'ana.horno' }),
        403,
        CODES.EMAIL_NOT_VERIFIED,
      );
    });
  });

  // ADR-0011, «Borrar la cuenta»: D-DELETE, D-DELETERECENT and D-DELETEAPI.
  describe('DELETE /me', () => {
    const accounts = {
      [ANA]: settingsOf('ana_cocina'),
      [BEA]: settingsOf('bea_horno', { onboardingAnswer: 'gusto' }),
    };

    it('asks for a fresh session, deletes the row and the user, and answers 204 with no body', async () => {
      const { tables } = await start(accounts);
      identity.deleteUser.mockResolvedValue(undefined);

      const response = await send('DELETE', 'ana-just-signed-in');

      expect(response.statusCode).toBe(204);
      expect(response.body).toBe('');
      expect(identity.verifyIdToken).toHaveBeenCalledExactlyOnceWith('ana-just-signed-in', {
        checkRevoked: true,
      });
      expect(identity.deleteUser).toHaveBeenCalledExactlyOnceWith(ANA);
      expect(tables.account(ANA)).toBeUndefined();
      expect(tables.account(BEA)).toEqual(accounts[BEA]);
      expect(tables.aliasKeys()).toContain(keyOf('ana_cocina'));
    });

    // D-DELETEAPI: a 403 of its own, not a 401, so the web asks for the password again (c14).
    it('answers 403 with its own code to a sign-in of more than 5 minutes ago, and deletes nothing', async () => {
      const { tables } = await start(accounts);

      expectRefusal(await send('DELETE', 'ana-verified'), 403, CODES.SIGN_IN_NOT_RECENT);
      expect(tables.steps).toEqual([]);
      expect(identity.deleteUser).not.toHaveBeenCalled();
    });

    it('answers 401 to a session revoked since its token was issued, and deletes nothing', async () => {
      const { tables } = await start(accounts);

      expectRefusal(
        await send('DELETE', 'ana-revoked-just-signed-in'),
        401,
        CODES.IDENTITY_TOKEN_REVOKED,
      );
      expect(tables.steps).toEqual([]);
    });

    it('answers 403 to an account whose email is not verified yet', async () => {
      const { tables } = await start(accounts);

      expectRefusal(await send('DELETE', 'ana-unverified'), 403, CODES.EMAIL_NOT_VERIFIED);
      expect(tables.steps).toEqual([]);
    });

    // D-DELETE: anyone may hold the password of the README account.
    it('answers 403 with its own code to the README account, and deletes nothing', async () => {
      const readme = { ...accounts, [ANA]: settingsOf('demo', { protected: true }) };
      const { tables } = await start(readme);

      expectRefusal(await send('DELETE', 'ana-just-signed-in'), 403, CODES.ACCOUNT_PROTECTED);
      expect(tables.account(ANA)).toEqual(readme[ANA]);
      expect(identity.deleteUser).not.toHaveBeenCalled();
    });

    // ADR-0011: nothing is deleted, and the person can try again later.
    it('answers 503 and keeps the account when Identity Platform does not answer', async () => {
      const { tables } = await start(accounts);
      identity.deleteUser.mockRejectedValue(new CodedError(CODES.IDENTITY_PROVIDER_UNAVAILABLE));

      expectRefusal(
        await send('DELETE', 'ana-just-signed-in'),
        503,
        CODES.IDENTITY_PROVIDER_UNAVAILABLE,
      );
      expect(tables.account(ANA)).toEqual(accounts[ANA]);
    });

    it('answers 204 and deletes the row when Identity Platform no longer has the user', async () => {
      const { tables } = await start(accounts);
      identity.deleteUser.mockRejectedValue(new CodedError(CODES.IDENTITY_USER_NOT_FOUND));

      expect((await send('DELETE', 'ana-just-signed-in')).statusCode).toBe(204);
      expect(tables.account(ANA)).toBeUndefined();
    });

    // The guard found the row, and another deletion took it before the lock (ADR-0011).
    it('answers 401 when the row of the account is gone after the guard', async () => {
      await start({ [BEA]: accounts[BEA] });

      expectRefusal(await send('DELETE', 'ana-just-signed-in'), 401, CODES.ACCOUNT_NOT_FOUND);
      expect(identity.deleteUser).not.toHaveBeenCalled();
    });

    // From the independent verification of T13.1: the commit fails once the user is gone, and
    // neither the answer nor the log says which account it was (D-SENTRY).
    it('answers a bare 500 with nothing of the account when the commit fails after the user is gone', async () => {
      await start(accounts, (store) => ({
        ...store,
        inTransaction: (work) =>
          store.inTransaction(async (transaction) => {
            await work(transaction);
            throw new Error('commit');
          }),
      }));
      identity.deleteUser.mockResolvedValue(undefined);

      const response = await send('DELETE', 'ana-just-signed-in');

      expect(response.statusCode).toBe(500);
      expect(response.body).not.toContain(ANA);
      expect(response.body).not.toContain('ACCOUNT_DELETION');
      const logged = logs.join(' ');
      expect(logged).not.toContain(ANA);
      expect(logged).toContain(CODES.ACCOUNT_DELETION_NOT_COMMITTED);
    });

    it('deletes only the account of the session, whatever the body or the query names', async () => {
      const { tables } = await start(accounts);
      identity.deleteUser.mockResolvedValue(undefined);

      const response = await send('DELETE', 'ana-just-signed-in', { id: BEA }, `/me?id=${BEA}`);

      expect(response.statusCode).toBe(204);
      expect(tables.account(BEA)).toEqual(accounts[BEA]);
      expect(identity.deleteUser).toHaveBeenCalledExactlyOnceWith(ANA);
    });
  });
});
