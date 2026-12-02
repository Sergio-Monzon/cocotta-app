import { apiErrorSchema, meResponseSchema } from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { AccountSettings } from '../../../../src/accounts/application/ports/account-settings-store.js';
import { CLOCK } from '../../../../src/shared/clock/clock.js';
import { CODES } from '../../../../src/shared/errors/codes.js';
import { fakeAccountSettingsStore, settingsOf } from '../../../support/account-settings-fakes.js';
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

const TOKENS = {
  'ana-verified': identityOf(ANA, true),
  'ana-unverified': identityOf(ANA, false),
  'bea-verified': identityOf(BEA, true),
};

describe('/me, the account of the session', () => {
  let app: NestFastifyApplication | undefined;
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
  ) {
    const tables = fakeAccountSettingsStore(accounts);
    const moduleRef = await testingAppModule({
      identity: fakeIdentity(TOKENS),
      accounts: fakeAccounts([ANA, BEA]),
      accountSettings: tables.store,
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

  async function send(method: 'GET' | 'PATCH', token: string, payload?: unknown) {
    const started = app ?? (await start()).app;
    return started.inject({
      method,
      url: '/me',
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
      });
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

    it('answers the account as it is to an empty body, and writes nothing', async () => {
      const { tables } = await start();

      const response = await send('PATCH', 'ana-verified', {});

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ alias: 'ana_cocina' });
      expect(tables.steps).toEqual(['read']);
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
});
