import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, describe, expect, it } from 'vitest';

import { limitEachAddress } from '../../../src/create-app.js';
import { corsOptions } from '../../../src/shared/http/cors.js';
import { RequestLimiter } from '../../../src/shared/http/request-limiter.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../support/fakes.js';
import { ProbeController } from '../../support/probe.controller.js';
import { testingAppModule } from '../../support/testing-app.js';

const ANA = 'ana-uid';
const BEA = 'bea-uid';
const WEB_ORIGIN = 'https://web.cocotta.test';

// How many requests a source may send in a minute (D-RATELIMIT, ADR-0017), with limits of two so that
// the test does not send hundreds.
describe('the limits of requests', () => {
  let app: NestFastifyApplication | undefined;

  async function start(perAccount: number, perAddress?: number) {
    const moduleRef = await testingAppModule({
      identity: fakeIdentity({ ana: identityOf(ANA, true), bea: identityOf(BEA, true) }),
      accounts: fakeAccounts([ANA, BEA]),
      limiter: new RequestLimiter(perAccount),
      controllers: [ProbeController],
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    app.enableCors(corsOptions(WEB_ORIGIN));
    if (perAddress !== undefined) limitEachAddress(app, new RequestLimiter(perAddress));
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    return app;
  }

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const get = (
    started: NestFastifyApplication,
    url: string,
    headers: Record<string, string> = {},
  ) => started.inject({ method: 'GET', url, headers: { origin: WEB_ORIGIN, ...headers } });

  it('refuses an account that sends too many, says when to try again, and leaves the others', async () => {
    const started = await start(2);
    const asAna = { authorization: 'Bearer ana' };
    expect((await get(started, '/probe/verified', asAna)).statusCode).toBe(200);
    expect((await get(started, '/probe/verified', asAna)).statusCode).toBe(200);

    const refused = await get(started, '/probe/verified', asAna);
    expect(refused.statusCode).toBe(429);
    expect(refused.json()).toEqual({ statusCode: 429, code: 'REQUESTS_TOO_FAST' });
    expect(refused.headers['retry-after']).toBe('60');
    expect(refused.headers['access-control-allow-origin']).toBe(WEB_ORIGIN);

    expect(
      (await get(started, '/probe/verified', { authorization: 'Bearer bea' })).statusCode,
    ).toBe(200);
  });

  it('refuses an address that sends too many, also without a session, but never /health', async () => {
    const started = await start(100, 2);
    const from = { 'x-forwarded-for': '198.51.100.1, 203.0.113.7' };
    expect((await get(started, '/probe/public', from)).statusCode).toBe(200);
    expect((await get(started, '/probe/public', from)).statusCode).toBe(200);

    const refused = await get(started, '/probe/public', from);
    expect(refused.statusCode).toBe(429);
    expect(refused.json()).toEqual({ statusCode: 429, code: 'REQUESTS_TOO_FAST' });
    expect(refused.headers['retry-after']).toBe('60');
    expect(refused.headers['access-control-allow-origin']).toBe(WEB_ORIGIN);

    expect((await get(started, '/health', from)).statusCode).toBe(200);
    // What the sender writes before the address that Google adds changes nothing.
    const spoofed = { 'x-forwarded-for': '198.51.100.99, 203.0.113.7' };
    expect((await get(started, '/probe/public', spoofed)).statusCode).toBe(429);
    expect(
      (await get(started, '/probe/public', { 'x-forwarded-for': '203.0.113.8' })).statusCode,
    ).toBe(200);
  });
});
