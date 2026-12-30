import { markResponseSchema, todaysMarkResponseSchema } from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CLOCK } from '../../../../src/shared/clock/clock.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../../support/fakes.js';
import { fakeMarkStore } from '../../../support/mark-fakes.js';
import { testingAppModule } from '../../../support/testing-app.js';

// The marks of the session, through the real Fastify adapter, guard, filter and use cases. The tables
// are a stand-in: the integration tests use the real ones, on Postgres.

const ANA = 'ana-uid';
const BEA = 'bea-uid';
const SOUP = '22222222-2222-4222-8222-222222222222';
const HIDDEN = '11111111-1111-4111-8111-111111111111';
const TODAY = '2027-01-13';

describe('the marks of the session', () => {
  let app: NestFastifyApplication;
  let now: Date;
  let tables: ReturnType<typeof fakeMarkStore>;

  beforeEach(async () => {
    now = new Date('2027-01-13T11:00:00Z');
    tables = fakeMarkStore({ visible: [SOUP] });
    const moduleRef = await testingAppModule({
      identity: fakeIdentity({ ana: identityOf(ANA, true), bea: identityOf(BEA, true) }),
      accounts: fakeAccounts([ANA, BEA]),
      marks: tables.store,
    })
      .overrideProvider(CLOCK)
      .useValue({ now: () => now })
      .compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterEach(async () => {
    await app.close();
  });

  const call = (method: 'GET' | 'POST' | 'DELETE', path: string, token = 'ana') =>
    app.inject({ method, url: `/recipes/${path}`, headers: { authorization: `Bearer ${token}` } });
  const dayOf = async (token = 'ana') =>
    todaysMarkResponseSchema.parse((await call('GET', `${SOUP}/marks`, token)).json()).day;

  it('marks a recipe, finds the mark and withdraws it', async () => {
    expect(await dayOf()).toBeNull();

    const marked = await call('POST', `${SOUP}/marks`);
    expect(marked.statusCode).toBe(201);
    expect(markResponseSchema.parse(marked.json())).toEqual({
      day: TODAY,
      celebration: 'complete',
      level: null,
    });
    expect(await dayOf()).toBe(TODAY);

    const withdrawn = await call('DELETE', `${SOUP}/marks/${TODAY}`);
    expect([withdrawn.statusCode, withdrawn.body]).toEqual([204, '']);
    expect(await dayOf()).toBeNull();
  });

  it('answers a second mark of the day with 409', async () => {
    await call('POST', `${SOUP}/marks`);

    const again = await call('POST', `${SOUP}/marks`);

    expect(again.json()).toEqual({ statusCode: 409, code: 'RECIPE_ALREADY_MARKED' });
  });

  it('answers a recipe that the account cannot see with the 404 of one that never was', async () => {
    const hidden = await call('POST', `${HIDDEN}/marks`);

    expect(hidden.json()).toEqual({ statusCode: 404, code: 'RECIPE_NOT_FOUND' });
  });

  it('answers the sixteenth mark of the day with 429', async () => {
    for (let time = 0; time < 15; time += 1) {
      await call('POST', `${SOUP}/marks`);
      await call('DELETE', `${SOUP}/marks/${TODAY}`);
    }

    const full = await call('POST', `${SOUP}/marks`);

    expect(full.json()).toEqual({ statusCode: 429, code: 'MARKS_DAILY_FULL' });
  });

  it('answers 409 when the day of the mark is over', async () => {
    await call('POST', `${SOUP}/marks`);
    now = new Date('2027-01-14T11:00:00Z');

    const late = await call('DELETE', `${SOUP}/marks/${TODAY}`);

    expect(late.json()).toEqual({ statusCode: 409, code: 'MARK_DAY_OVER' });
  });

  it('never shows nor withdraws the mark of another account', async () => {
    await call('POST', `${SOUP}/marks`);

    expect(await dayOf('bea')).toBeNull();
    expect((await call('DELETE', `${SOUP}/marks/${TODAY}`, 'bea')).statusCode).toBe(204);
    expect(await dayOf()).toBe(TODAY);
  });
});
