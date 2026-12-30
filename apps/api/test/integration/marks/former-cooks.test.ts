import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Kysely } from 'kysely';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { Database } from '../../../src/shared/database/database.js';
import { insertAccount } from '../support/accounts.js';
import { createMigratedDatabase, startPostgres } from '../support/postgres.js';

// What stays of the marks of an account that is deleted (ADR-0021 § 4). A trigger does it, so the
// tests go straight to the tables: «Sí, apruebo las dos reglas» (PO, 2026-12-29).

const ANA = 'ana-uid';
const BEA = 'bea-uid';
const NOON = new Date('2027-01-13T11:00:00Z');
const TODAY = '2027-01-13';

describe('the marks of a deleted account, on a real Postgres', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let database: Kysely<Database> | undefined;

  function started() {
    if (database === undefined) throw new Error('beforeAll did not finish.');
    return database;
  }

  beforeAll(async () => {
    container = await startPostgres();
    database = await createMigratedDatabase(container, 'former_cooks');
  });

  afterAll(async () => {
    await database?.destroy();
    await container?.stop();
  });

  beforeEach(async () => {
    await insertAccount(started(), { id: ANA, alias: 'ana' });
    await insertAccount(started(), { id: BEA, alias: 'bea' });
  });

  afterEach(async () => {
    await database?.deleteFrom('accounts').execute();
    await database?.deleteFrom('recipes').execute();
    await sql`truncate alias_keys cascade`.execute(started());
  });

  async function newRecipe({ of = BEA, published = true } = {}): Promise<string> {
    const { id } = await started()
      .insertInto('recipes')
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
  const mark = (recipe: string, { by = ANA, day = TODAY, withdrawn = false } = {}) =>
    started()
      .insertInto('recipe_marks')
      .values({
        account_id: by,
        recipe_id: recipe,
        day,
        created_at: NOON,
        withdrawn_at: withdrawn ? NOON : null,
      })
      .execute();
  const rows = () =>
    started().selectFrom('recipe_marks').select(['account_id', 'recipe_id']).execute();
  const formerCooks = () =>
    started().selectFrom('recipe_former_cooks').select(['recipe_id', 'people']).execute();
  const deleteAccount = (id: string) =>
    started().deleteFrom('accounts').where('id', '=', id).execute();

  it('deletes its marks, and keeps one nameless person in each recipe that it cooked', async () => {
    const bread = await newRecipe();
    const soup = await newRecipe();
    await mark(bread);
    await mark(bread, { day: '2027-01-14' });
    await mark(soup, { withdrawn: true });
    await mark(bread, { by: BEA });

    await deleteAccount(ANA);

    expect(await rows()).toMatchObject([{ account_id: BEA, recipe_id: bread }]);
    // Bread once, though it cooked it twice. Soup never, because it withdrew that mark.
    expect(await formerCooks()).toEqual([{ recipe_id: bread, people: 1 }]);
  });

  it('never counts the author among those who cooked their recipe', async () => {
    const bread = await newRecipe();
    await mark(bread, { by: BEA });
    await mark(bread);

    await deleteAccount(BEA);

    expect(await formerCooks()).toEqual([]);
    expect(await rows()).toMatchObject([{ account_id: ANA, recipe_id: bread }]);
  });

  it('adds up the people who leave, and does not touch the recipe', async () => {
    const cat = 'cat-uid';
    await insertAccount(started(), { id: cat, alias: 'cat' });
    const bread = await newRecipe({ of: cat });
    const secret = await newRecipe({ of: BEA, published: false });
    await mark(bread);
    await mark(bread, { by: BEA });
    await mark(secret, { by: BEA });
    const updated = () =>
      started().selectFrom('recipes').select('updated_at').where('id', '=', bread).execute();
    const before = await updated();

    await deleteAccount(ANA);
    await deleteAccount(BEA);

    expect(await formerCooks()).toEqual([{ recipe_id: bread, people: 2 }]);
    expect(await updated()).toEqual(before);
  });

  it('forgets the number with the recipe', async () => {
    const bread = await newRecipe();
    await mark(bread);
    await deleteAccount(ANA);

    await started().deleteFrom('recipes').where('id', '=', bread).execute();

    expect(await formerCooks()).toEqual([]);
  });

  it('lets two people who cooked for each other leave at once', async () => {
    const db = started();
    for (let round = 0; round < 10; round += 1) {
      const pairs = await Promise.all(
        Array.from({ length: 6 }, async (_, n) => ({
          ofAna: await newRecipe({ of: ANA }),
          ofBea: await newRecipe({ of: BEA }),
          at: new Date(NOON.getTime() + n),
        })),
      );
      await db
        .insertInto('recipe_marks')
        .values(
          pairs.flatMap(({ ofAna, ofBea, at }) => [
            { account_id: ANA, recipe_id: ofBea, day: TODAY, created_at: at },
            { account_id: BEA, recipe_id: ofAna, day: TODAY, created_at: at },
          ]),
        )
        .execute();

      await Promise.all([deleteAccount(ANA), deleteAccount(BEA)]);

      expect(await formerCooks()).toHaveLength(12);
      await db.deleteFrom('recipes').execute();
      await sql`truncate alias_keys cascade`.execute(db);
      await insertAccount(db, { id: ANA, alias: 'ana' });
      await insertAccount(db, { id: BEA, alias: 'bea' });
    }
  });
});
