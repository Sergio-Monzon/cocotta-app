import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { close, flush } from '@sentry/nestjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { FirebaseIdentityProvider } from '../../../../src/accounts/adapters/identity/firebase-identity-provider.js';
import { CODES } from '../../../../src/shared/errors/codes.js';
import { startSentry } from '../../../../src/shared/observability/start-sentry.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../../support/fakes.js';
import {
  idToken,
  MALFORMED_TOKENS,
  startOfflineIdentityPlatform,
  type FakeGoogle,
  type OfflineIdentityPlatform,
} from '../../../support/identity-platform.js';
import { ProbeController } from '../../../support/probe.controller.js';
import { recordingLogger } from '../../../support/recording-logger.js';
import { testingAppModule } from '../../../support/testing-app.js';
import { startFakeSentry, type FakeSentry } from '../../../shared/observability/fake-sentry.js';

// Recognisable values, so that finding them anywhere is a leak: the token that each request sends,
// and the uid that the provider reads from it.
const UID = 'uid-that-must-not-leave-7c2d';
const STRANGER = 'stranger-uid-that-must-not-leave-4e1a';
const FORGED = 'forged-token-that-must-not-leave';
const TOKENS = {
  'unverified-token-that-must-not-leave': identityOf(UID, false),
  'stranger-token-that-must-not-leave': identityOf(STRANGER, true),
  'unavailable-token-that-must-not-leave': { fails: CODES.IDENTITY_PROVIDER_UNAVAILABLE },
  'failed-token-that-must-not-leave': { fails: CODES.IDENTITY_PROVIDER_FAILED },
};
const SECRETS = [...Object.keys(TOKENS), FORGED, UID, STRANGER];

/** Instead of the 10 s of D-VERIFYDEADLINE, so that the test of a Google that hangs ends soon. */
const VERIFY_TIMEOUT_FOR_THE_TEST = 300;

// Over a real socket, with a DSN that points at a local fake, as in `sentry.http.test.ts`: the
// guard's answers reach Sentry only when they are a 5xx, with their code, and nothing that the
// request carried reaches Sentry, the logs or the body of the answer.
describe('The answers of the guard, in Sentry and in the logs', () => {
  let sentry: FakeSentry;
  let app: NestFastifyApplication;
  let url: string;
  const logs: string[] = [];

  beforeAll(async () => {
    sentry = await startFakeSentry();
    expect(
      startSentry({
        SENTRY_DSN: sentry.dsn,
        SENTRY_ENVIRONMENT: 'test',
        SENTRY_RELEASE: 'cocotta-api@test',
        SENTRY_SAMPLE_RATE: '1',
      }),
    ).toBe(true);

    const moduleRef = await testingAppModule({
      identity: fakeIdentity(TOKENS),
      accounts: fakeAccounts([UID]),
      controllers: [ProbeController],
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: recordingLogger(logs),
    });
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
    await close();
    await sentry.close();
  });

  beforeEach(() => {
    sentry.envelopes.length = 0;
    logs.length = 0;
  });

  /** Sends `token` to the route that asks for a verified email, and waits for Sentry. */
  async function send(token: string, api = url): Promise<{ status: number; body: string }> {
    const response = await fetch(`${api}/probe/verified`, {
      headers: { authorization: `Bearer ${token}` },
    });
    const body = await response.text();
    await flush(5000);
    return { status: response.status, body };
  }

  function expectNoSecretIn(texts: string[]): void {
    for (const secret of SECRETS) for (const text of texts) expect(text).not.toContain(secret);
  }

  it.each([
    ['a token that the provider does not accept', FORGED, 401],
    ['a valid token with no account', 'stranger-token-that-must-not-leave', 401],
    ['an email that is not verified', 'unverified-token-that-must-not-leave', 403],
  ])('does not report %s, an expected answer, nor log it', async (_name, token, status) => {
    const answer = await send(token);

    expect(answer.status).toBe(status);
    expect(sentry.events()).toEqual([]);
    expect(logs).toEqual([]);
    expectNoSecretIn([answer.body]);
  });

  it('reports a provider that does not answer with its code, and nothing of the request', async () => {
    const answer = await send('unavailable-token-that-must-not-leave');

    expect(answer.status).toBe(503);
    const events = sentry.events();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      exception: {
        values: [{ type: 'CodedError', value: CODES.IDENTITY_PROVIDER_UNAVAILABLE }],
      },
    });
    expect(logs.join('\n')).toContain(CODES.IDENTITY_PROVIDER_UNAVAILABLE);
    expectNoSecretIn([answer.body, ...sentry.envelopes, ...logs]);
  });

  it('reports anything else that the provider refuses as a 500, with its code', async () => {
    const answer = await send('failed-token-that-must-not-leave');

    expect(answer.status).toBe(500);
    expect(sentry.events()).toHaveLength(1);
    expect(sentry.events()[0]).toMatchObject({
      exception: { values: [{ type: 'CodedError', value: CODES.IDENTITY_PROVIDER_FAILED }] },
    });
    expectNoSecretIn([answer.body, ...sentry.envelopes, ...logs]);
  });

  // The adapter of Firebase, on an Identity Platform with no network (`support/identity-platform`):
  // what the Admin SDK throws for each token decides the answer, not a stand-in that knows it.
  describe('with the adapter of Firebase', () => {
    let platform: OfflineIdentityPlatform | undefined;
    let api: NestFastifyApplication | undefined;
    let apiUrl: string;

    function google(): FakeGoogle {
      if (platform === undefined) throw new Error('beforeAll did not finish.');
      return platform.google;
    }

    beforeAll(async () => {
      platform = startOfflineIdentityPlatform();
      const moduleRef = await testingAppModule({
        // D-VERIFYDEADLINE is 10 s, which the unit tests of the adapter pin with fake timers. Here
        // the request goes over a real socket, so a shorter deadline keeps the test fast.
        identity: new FirebaseIdentityProvider(platform.auth, {
          verifyTimeoutMs: VERIFY_TIMEOUT_FOR_THE_TEST,
        }),
        accounts: fakeAccounts([UID]),
        controllers: [ProbeController],
      }).compile();
      api = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
        logger: recordingLogger(logs),
      });
      await api.listen(0, '127.0.0.1');
      apiUrl = await api.getUrl();
    });

    afterAll(async () => {
      await api?.close();
      await platform?.stop();
    });

    beforeEach(() => {
      google().answer('its keys');
    });

    // JD-2: anyone can send these, and each one used to cost a 500, an event in Sentry and a log.
    it.each(MALFORMED_TOKENS)(
      'answers 401 to a token with %s, and neither reports it nor logs it',
      async (_name, token) => {
        const answer = await send(token, apiUrl);

        expect(answer.status).toBe(401);
        expect(JSON.parse(answer.body)).toEqual({
          statusCode: 401,
          code: CODES.IDENTITY_TOKEN_INVALID,
        });
        expect(sentry.events()).toEqual([]);
        expect(logs).toEqual([]);
      },
    );

    // JD-1: with no keys, no token can be checked, and operators have to see it.
    it('reports the keys of Google out of reach as a 503, with its code', async () => {
      const token = idToken(UID);
      google().answer('no connection');

      const answer = await send(token, apiUrl);

      expect(answer.status).toBe(503);
      expect(JSON.parse(answer.body)).toEqual({
        statusCode: 503,
        code: CODES.IDENTITY_PROVIDER_UNAVAILABLE,
      });
      const events = sentry.events();
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        exception: {
          values: [{ type: 'CodedError', value: CODES.IDENTITY_PROVIDER_UNAVAILABLE }],
        },
      });
      expect(logs.join('\n')).toContain(CODES.IDENTITY_PROVIDER_UNAVAILABLE);
      for (const text of [answer.body, ...sentry.envelopes, ...logs]) {
        expect(text).not.toContain(token);
      }
      expectNoSecretIn([answer.body, ...sentry.envelopes, ...logs]);
    });

    // D-VERIFYDEADLINE: Google takes the connection and never answers, and the SDK would wait as
    // long as the connection lasts, with the request to the API waiting behind it.
    it('reports a Google that never answers as a 503 at the deadline, with its code', async () => {
      const token = idToken(UID);
      google().answer('no answer');
      const sent = Date.now();

      const answer = await send(token, apiUrl);

      expect(answer.status).toBe(503);
      expect(Date.now() - sent).toBeGreaterThanOrEqual(VERIFY_TIMEOUT_FOR_THE_TEST);
      expect(JSON.parse(answer.body)).toEqual({
        statusCode: 503,
        code: CODES.IDENTITY_PROVIDER_UNAVAILABLE,
      });
      expect(sentry.events()).toHaveLength(1);
      expect(sentry.events()[0]).toMatchObject({
        exception: {
          values: [{ type: 'CodedError', value: CODES.IDENTITY_PROVIDER_UNAVAILABLE }],
        },
      });
      for (const text of [answer.body, ...sentry.envelopes, ...logs]) {
        expect(text).not.toContain(token);
      }
    });
  });
});
