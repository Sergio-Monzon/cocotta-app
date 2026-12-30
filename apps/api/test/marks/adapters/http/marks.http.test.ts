import { markResponseSchema } from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CLOCK } from '../../../../src/shared/clock/clock.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../../support/fakes.js';
import { fakeMarkStore } from '../../../support/mark-fakes.js';
import { fixedClock } from '../../../support/sign-up-fakes.js';
import { testingAppModule } from '../../../support/testing-app.js';

// The marks of the session, through the real Fastify adapter, guard, filter and use cases. The tables
// are a stand-in: the integration tests use the real ones, on Postgres.

const ANA = 'ana-uid';
const SOUP = '22222222-2222-4222-8222-222222222222';
const HIDDEN = '11111111-1111-4111-8111-111111111111';
const TODAY = '2027-01-13';

describe('the marks of the session', () => {
  let app: NestFastifyApplication;
  let tables: ReturnType<typeof fakeMarkStore>;

  beforeEach(async () => {
    tables = fakeMarkStore({ visible: [SOUP] });
    const moduleRef = await testingAppModule({
      identity: fakeIdentity({ ana: identityOf(ANA, true) }),
      accounts: fakeAccounts([ANA]),
      marks: tables.store,
    })
      .overrideProvider(CLOCK)
      .useValue(fixedClock(new Date('2027-01-13T11:00:00Z')))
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

  const mark = (recipe: string) =>
    app.inject({
      method: 'POST',
      url: `/recipes/${recipe}/marks`,
      headers: { authorization: 'Bearer ana' },
    });

  it('marks a recipe today', async () => {
    const marked = await mark(SOUP);
    expect(marked.statusCode).toBe(201);
    expect(markResponseSchema.parse(marked.json())).toEqual({
      day: TODAY,
      celebration: 'complete',
      level: null,
    });
  });

  it('answers a second mark of the day with 409', async () => {
    await mark(SOUP);

    const again = await mark(SOUP);

    expect(again.json()).toEqual({ statusCode: 409, code: 'RECIPE_ALREADY_MARKED' });
  });

  it('answers a recipe that the account cannot see with the 404 of one that never was', async () => {
    const hidden = await mark(HIDDEN);

    expect(hidden.json()).toEqual({ statusCode: 404, code: 'RECIPE_NOT_FOUND' });
  });

  it('answers the sixteenth mark of the day with 429', async () => {
    for (let time = 0; time < 15; time += 1) {
      tables.rows.push({ accountId: ANA, recipeId: SOUP, day: TODAY, withdrawn: true });
    }

    const full = await mark(SOUP);

    expect(full.json()).toEqual({ statusCode: 429, code: 'MARKS_DAILY_FULL' });
  });
});
