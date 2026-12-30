import { randomUUID } from 'node:crypto';

import { markResponseSchema } from '@cocotta/contracts';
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

  const call = (recipe: string, token = 'ana') =>
    started().app.inject({
      method: 'POST',
      url: `/recipes/${recipe}/marks`,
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
    const response = await call(recipe, token);
    expect(response.statusCode, response.body).toBe(201);
    return markResponseSchema.parse(response.json());
  }
  const rows = () =>
    started()
      .db.selectFrom('recipe_marks')
      .select(['account_id', 'recipe_id', 'day', 'created_at', 'withdrawn_at'])
      .orderBy('day')
      .execute();

  it('saves the mark on the day of the account', async () => {
    const bread = await newRecipe();

    expect(await mark(bread)).toEqual({ day: TODAY, celebration: 'complete', level: null });
    expect(await rows()).toEqual([
      { account_id: ANA, recipe_id: bread, day: TODAY, created_at: NOON, withdrawn_at: null },
    ]);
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
        const refused = await call(recipe);
        expect(refused.json()).toEqual({ statusCode: 404, code: 'RECIPE_NOT_FOUND' });
      }
      expect(await rows()).toEqual([]);
      expect(await mark(secret, 'bea')).toMatchObject({ day: TODAY });
    });
  });

  describe('at once', () => {
    it('saves one of two marks of the same recipe', async () => {
      const bread = await newRecipe();

      const answers = await Promise.all([call(bread), call(bread)]);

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

      const answers = await Promise.all(recipes.map((recipe) => call(recipe)));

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
