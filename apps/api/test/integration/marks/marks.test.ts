import { randomUUID } from 'node:crypto';

import { markResponseSchema, todaysMarkResponseSchema } from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Kysely } from 'kysely';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { KyselyMarkStore } from '../../../src/marks/adapters/persistence/kysely-mark-store.js';
import { CLOCK } from '../../../src/shared/clock/clock.js';
import type { Database } from '../../../src/shared/database/database.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../support/fakes.js';
import { testingAppModule } from '../../support/testing-app.js';
import { insertAccount } from '../support/accounts.js';
import { createMigratedDatabase, startPostgres } from '../support/postgres.js';

// The marks of the session on a real Postgres, from the request to the row. What can go wrong here is a
// counter that lies, and one account that reaches the marks of another.

const ANA = 'ana-uid';
const BEA = 'bea-uid';
/** A Wednesday, at noon in Madrid. */
const NOON = new Date('2027-01-13T11:00:00Z');
const TODAY = '2027-01-13';

describe('the marks, on a real Postgres', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let database: Kysely<Database> | undefined;
  let app: NestFastifyApplication | undefined;
  let now = NOON;

  function started() {
    if (database === undefined || app === undefined) {
      throw new Error('beforeAll did not finish.');
    }
    return { db: database, app };
  }

  beforeAll(async () => {
    container = await startPostgres();
    database = await createMigratedDatabase(container, 'marks');
    const moduleRef = await testingAppModule({
      identity: fakeIdentity({ ana: identityOf(ANA, true), bea: identityOf(BEA, true) }),
      accounts: fakeAccounts([ANA, BEA]),
      marks: new KyselyMarkStore(database),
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

  afterAll(async () => {
    await app?.close();
    await database?.destroy();
    await container?.stop();
  });

  beforeEach(async () => {
    now = NOON;
    await insertAccount(started().db, { id: ANA, alias: 'ana' });
    await insertAccount(started().db, { id: BEA, alias: 'bea' });
  });

  afterEach(async () => {
    await database?.deleteFrom('accounts').execute();
    await database?.deleteFrom('recipes').execute();
    await sql`truncate alias_keys cascade`.execute(started().db);
  });

  const call = (method: 'GET' | 'POST' | 'DELETE', path: string, token = 'ana') =>
    started().app.inject({
      method,
      url: `/recipes/${path}`,
      headers: { authorization: `Bearer ${token}` },
    });
  async function newRecipe({ of = BEA, published = true } = {}): Promise<string> {
    const { id } = await started()
      .db.insertInto('recipes')
      .values({
        account_id: of,
        title: 'Pan',
        steps: ['Hornea.'],
        difficulty: 'easy',
        published_at: published ? NOON : null,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    return id;
  }
  async function mark(recipe: string, token = 'ana') {
    const response = await call('POST', `${recipe}/marks`, token);
    expect(response.statusCode, response.body).toBe(201);
    return markResponseSchema.parse(response.json());
  }
  const today = async (recipe: string, token = 'ana') =>
    todaysMarkResponseSchema.parse((await call('GET', `${recipe}/marks`, token)).json()).day;
  const rows = () =>
    started()
      .db.selectFrom('recipe_marks')
      .select(['account_id', 'recipe_id', 'day', 'created_at', 'withdrawn_at'])
      .orderBy('day')
      .execute();

  it('saves the mark, finds it and withdraws it without deleting its row', async () => {
    const bread = await newRecipe();

    expect(await mark(bread)).toEqual({ day: TODAY, celebration: 'complete', level: null });
    expect(await today(bread)).toBe(TODAY);
    const row = { account_id: ANA, recipe_id: bread, day: TODAY, created_at: NOON };
    expect(await rows()).toEqual([{ ...row, withdrawn_at: null }]);

    now = new Date('2027-01-13T12:00:00Z');
    expect((await call('DELETE', `${bread}/marks/${TODAY}`)).statusCode).toBe(204);
    expect(await today(bread)).toBeNull();
    expect(await rows()).toEqual([{ ...row, withdrawn_at: now }]);
  });

  it('keeps the first instant of a withdrawal when it is asked for twice', async () => {
    const bread = await newRecipe();
    await mark(bread);
    await call('DELETE', `${bread}/marks/${TODAY}`);
    now = new Date('2027-01-13T12:00:00Z');

    expect((await call('DELETE', `${bread}/marks/${TODAY}`)).statusCode).toBe(204);

    expect(await rows()).toMatchObject([{ withdrawn_at: NOON }]);
  });

  it('counts the withdrawn ones for the marks of the day, and for nothing else', async () => {
    const bread = await newRecipe();
    for (let time = 0; time < 15; time += 1) {
      // The first one is the first of the week. The rest come after withdrawing it.
      expect((await mark(bread)).celebration).toBe(time === 0 ? 'complete' : 'brief');
      await call('DELETE', `${bread}/marks/${TODAY}`);
    }

    const full = await call('POST', `${bread}/marks`);
    expect(full.json()).toEqual({ statusCode: 429, code: 'MARKS_DAILY_FULL' });

    now = new Date('2027-01-13T23:00:00Z');
    expect(await mark(bread)).toMatchObject({ day: '2027-01-14', celebration: 'complete' });
  });

  it.each([
    ['gusto', 'complete'],
    ['diario', 'brief'],
  ] as const)(
    'celebrates a new recipe of the same week as the answer %s asks',
    async (onboarding_answer, celebration) => {
      await started()
        .db.updateTable('accounts')
        .set({ onboarding_answer })
        .where('id', '=', ANA)
        .execute();
      await mark(await newRecipe());

      expect(await mark(await newRecipe())).toMatchObject({ celebration });
    },
  );

  it('takes the day from the zone that has come into force', async () => {
    const bread = await newRecipe();
    await started()
      .db.updateTable('accounts')
      .set({ pending_time_zone: 'America/New_York', pending_time_zone_starts_on: TODAY })
      .where('id', '=', ANA)
      .execute();
    now = new Date('2027-01-13T03:00:00Z');

    expect(await mark(bread)).toMatchObject({ day: '2027-01-12' });
    expect(await today(bread)).toBe('2027-01-12');
  });

  it('counts for the level each recipe cooked once, and the ones that are public now', async () => {
    const cooked = await newRecipe();
    await mark(cooked);
    now = new Date('2027-01-14T11:00:00Z');
    await mark(cooked);
    await newRecipe({ of: ANA });
    await newRecipe({ of: ANA });
    await newRecipe({ of: ANA, published: false });
    // One cooked and two published: with this one, four.
    expect(await mark(await newRecipe())).toMatchObject({ level: null });

    expect(await mark(await newRecipe())).toMatchObject({ level: 1 });
  });

  it('keeps what a person cooked in their level when the author deletes the recipe', async () => {
    const recipes = await Promise.all(Array.from({ length: 4 }, () => newRecipe()));
    for (const recipe of recipes) await mark(recipe);
    await started().db.deleteFrom('recipes').where('id', 'in', recipes).execute();

    expect(await mark(await newRecipe())).toMatchObject({ level: 1 });
  });

  describe('of someone else', () => {
    it('refuses a private recipe as one that never was, and takes the own one', async () => {
      const secret = await newRecipe({ published: false });

      for (const recipe of [secret, randomUUID(), 'not-an-id']) {
        const refused = await call('POST', `${recipe}/marks`);
        expect(refused.json()).toEqual({ statusCode: 404, code: 'RECIPE_NOT_FOUND' });
        expect(await today(recipe)).toBeNull();
      }
      expect(await rows()).toEqual([]);
      expect(await mark(secret, 'bea')).toMatchObject({ day: TODAY });
    });

    it('never shows nor withdraws the mark of another account', async () => {
      const bread = await newRecipe();
      await mark(bread);

      expect(await today(bread, 'bea')).toBeNull();
      expect((await call('DELETE', `${bread}/marks/${TODAY}`, 'bea')).statusCode).toBe(204);
      expect(await today(bread)).toBe(TODAY);
      // Nor do they count for the marks of the other one.
      expect(await mark(bread, 'bea')).toMatchObject({ celebration: 'complete' });
    });

    it('withdraws a mark of a recipe that its author has made private since', async () => {
      const bread = await newRecipe();
      await mark(bread);
      await started().db.updateTable('recipes').set({ published_at: null }).execute();

      // Still there, so that it can be withdrawn.
      expect(await today(bread)).toBe(TODAY);
      expect((await call('DELETE', `${bread}/marks/${TODAY}`)).statusCode).toBe(204);
      expect(await today(bread)).toBeNull();
    });
  });

  it('withdraws until half an hour after midnight, and only the day that was asked for', async () => {
    const bread = await newRecipe();
    await mark(bread);
    now = new Date('2027-01-13T23:10:00Z');
    await mark(bread);

    now = new Date('2027-01-13T23:30:00Z');
    expect((await call('DELETE', `${bread}/marks/${TODAY}`)).json()).toEqual({
      statusCode: 409,
      code: 'MARK_DAY_OVER',
    });
    now = new Date('2027-01-13T23:29:00Z');
    expect((await call('DELETE', `${bread}/marks/${TODAY}`)).statusCode).toBe(204);

    expect(await rows()).toMatchObject([
      { day: TODAY, withdrawn_at: now },
      { day: '2027-01-14', withdrawn_at: null },
    ]);
  });

  it.each(['2027-02-31', '9999-99-99', 'tomorrow', '9999-99-9%00'])(
    'finds nothing to withdraw on %s, which is no day',
    async (day) => {
      const bread = await newRecipe();
      await mark(bread);

      expect((await call('DELETE', `${bread}/marks/${day}`)).statusCode).toBe(204);
      expect((await call('DELETE', `not-an-id/marks/${day}`)).statusCode).toBe(204);
      expect(await today(bread)).toBe(TODAY);
    },
  );

  describe('at once', () => {
    it('saves one of two marks of the same recipe', async () => {
      const bread = await newRecipe();

      const answers = await Promise.all([
        call('POST', `${bread}/marks`),
        call('POST', `${bread}/marks`),
      ]);

      expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([201, 409]);
      expect(await rows()).toHaveLength(1);
    });

    it('never goes over the marks of the day', async () => {
      const recipes = await Promise.all(Array.from({ length: 18 }, () => newRecipe()));
      // So that only the first of the week and the one of the level are celebrated in full.
      await started()
        .db.updateTable('accounts')
        .set({ onboarding_answer: 'diario' })
        .where('id', '=', ANA)
        .execute();

      const answers = await Promise.all(recipes.map((recipe) => call('POST', `${recipe}/marks`)));

      expect(answers.filter(({ statusCode }) => statusCode === 201)).toHaveLength(15);
      expect(answers.filter(({ statusCode }) => statusCode === 429)).toHaveLength(3);
      expect(await rows()).toHaveLength(15);
      // Only one of them reaches the level, and only one is the first of the week.
      const complete = answers
        .filter(({ statusCode }) => statusCode === 201)
        .map((answer) => markResponseSchema.parse(answer.json()))
        .filter(({ celebration }) => celebration === 'complete');
      expect(complete.map(({ level }) => level).sort()).toEqual([1, null]);
    });
  });
});
