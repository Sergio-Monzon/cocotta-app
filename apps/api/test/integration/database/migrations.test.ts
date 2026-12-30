import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Kysely } from 'kysely';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createDatabase, type Database } from '../../../src/shared/database/database.js';
import { curatedIngredients } from '../../support/curated-ingredients.js';
import { insertAccount } from '../support/accounts.js';
import {
  composePostgresImage,
  createEmptyDatabase,
  extensionNames,
  migrateAllTheWayDown,
  migrateDownBefore,
  migrateUp,
  rowCounts,
  startPostgres,
} from '../support/postgres.js';

const ONLY_THE_DEFAULT_EXTENSION = ['plpgsql'];
const WITH_THE_SEARCH_EXTENSIONS = ['pg_trgm', 'plpgsql', 'unaccent'];

describe('migrations, on a real Postgres', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let databaseUrl: string;
  let db: Kysely<Database> | undefined;
  let databases = 0;

  function connected(): Kysely<Database> {
    if (db === undefined) throw new Error('No database: beforeEach did not finish.');
    return db;
  }

  async function appliedMigrations(): Promise<string | undefined> {
    const { rows } = await sql<{ count: string }>`
      select count(*) as count from pgmigrations
    `.execute(connected());
    return rows[0]?.count;
  }

  beforeAll(async () => {
    container = await startPostgres();
  });

  afterAll(async () => {
    await container?.stop();
  });

  beforeEach(async () => {
    if (container === undefined) throw new Error('No container: beforeAll did not finish.');
    databases += 1;
    databaseUrl = await createEmptyDatabase(container, `migrations_${String(databases)}`);
    db = createDatabase(databaseUrl);
  });

  afterEach(async () => {
    await db?.destroy();
  });

  it('runs on the Postgres version that compose.yaml pins', async () => {
    // `postgres:18.6-trixie` means version 18.6.
    const [, pinned] = /^postgres:(\d+\.\d+)-/.exec(await composePostgresImage()) ?? [];

    const { rows } = await sql<{ server_version: string }>`
      show server_version
    `.execute(connected());

    expect(pinned).toBeDefined();
    expect(rows[0]?.server_version.split(' ')[0]).toBe(pinned);
  });

  it('applies from an empty database and enables both extensions', async () => {
    expect(await extensionNames(connected())).toEqual(ONLY_THE_DEFAULT_EXTENSION);

    await migrateUp(databaseUrl);

    expect(await extensionNames(connected())).toEqual(WITH_THE_SEARCH_EXTENSIONS);
  });

  it('makes unaccent work through Kysely', async () => {
    await migrateUp(databaseUrl);

    const { rows } = await sql<{ plain: string }>`
      select unaccent('Piñón en cocción') as plain
    `.execute(connected());

    expect(rows).toEqual([{ plain: 'Pinon en coccion' }]);
  });

  it('makes similarity work through Kysely', async () => {
    await migrateUp(databaseUrl);

    const { rows } = await sql<{ close: number; unrelated: number }>`
      select similarity('tomate', 'tomates') as close, similarity('tomate', 'arroz') as unrelated
    `.execute(connected());

    // 'tomate' and 'tomates' share 6 of the 9 different trigrams in the two words.
    expect(rows[0]?.close).toBeCloseTo(6 / 9, 5);
    expect(rows[0]?.unrelated).toBe(0);
  });

  // The curated list is not demo data: without it, no recipe declares an allergen (D-INGLIST).
  it('loads the curated list, and no demo data', async () => {
    await migrateUp(databaseUrl);
    const list = await curatedIngredients();

    expect(await rowCounts(connected())).toEqual({
      accounts: 0,
      alias_keys: 0,
      collection_recipes: 0,
      collections: 0,
      discarded_photos: 0,
      ingredient_names: list.flatMap(({ name, otherNames }) => [name, ...otherNames]).length,
      ingredients: list.length,
      invitations: 0,
      photo_uploads: 0,
      recipe_former_cooks: 0,
      recipe_ingredients: 0,
      recipe_marks: 0,
      recipes: 0,
    });
  });

  it('does nothing when applied a second time', async () => {
    await migrateUp(databaseUrl);
    const afterFirstRun = await appliedMigrations();

    const output = await migrateUp(databaseUrl);

    expect(output).toContain('No migrations to run');
    expect(await appliedMigrations()).toBe(afterFirstRun);
  });

  it('removes both extensions on the way down', async () => {
    await migrateUp(databaseUrl);
    expect(await extensionNames(connected())).toEqual(WITH_THE_SEARCH_EXTENSIONS);

    await migrateAllTheWayDown(databaseUrl);

    expect(await extensionNames(connected())).toEqual(ONLY_THE_DEFAULT_EXTENSION);
    expect(await appliedMigrations()).toBe('0');
    await expect(sql`select unaccent('a')`.execute(connected())).rejects.toThrow(/unaccent/);
    await expect(sql`select similarity('a', 'b')`.execute(connected())).rejects.toThrow(
      /similarity/,
    );
  });

  // Each migration has its way down, and the downs together leave nothing of theirs behind: no table,
  // and no function of the triggers.
  it('leaves no table and no function on the way down', async () => {
    await migrateUp(databaseUrl);

    await migrateAllTheWayDown(databaseUrl);

    const { rows } = await sql<{ name: string }>`
      select table_name as name from information_schema.tables
      where table_schema = 'public' and table_name <> 'pgmigrations'
      union all
      select proname from pg_proc where pronamespace = 'public'::regnamespace
    `.execute(connected());
    expect(rows).toEqual([]);
  });

  // Taking the list out must not touch what people wrote, and loading it links it all again.
  it('keeps the saved recipes when the list goes and comes back', async () => {
    await migrateUp(databaseUrl);
    await insertAccount(connected(), { id: 'ana', alias: 'ana' });
    const { id } = await connected()
      .insertInto('recipes')
      .values({ account_id: 'ana', title: 'Sopa' })
      .returning('id')
      .executeTakeFirstOrThrow();
    await connected()
      .insertInto('recipe_ingredients')
      .values({
        recipe_id: id,
        position: 0,
        name: 'leche',
        name_key: 'leche',
        ingredient_id: 'leche',
      })
      .execute();
    const saved = () =>
      connected().selectFrom('recipe_ingredients').select(['name', 'ingredient_id']).execute();

    await migrateDownBefore('load-ingredients', databaseUrl);
    expect(await saved()).toEqual([{ name: 'leche', ingredient_id: null }]);

    await migrateUp(databaseUrl);
    expect(await saved()).toEqual([{ name: 'leche', ingredient_id: 'leche' }]);
  });

  // ADR-0018 § 3: neither way loses what an author said of an ingredient.
  it('takes the allergens of each ingredient back to its recipe on the way down', async () => {
    await migrateUp(databaseUrl);
    await insertAccount(connected(), { id: 'ana-uid', alias: 'ana' });
    const { id } = await connected()
      .insertInto('recipes')
      .values({ account_id: 'ana-uid', title: 'Sopa', added_allergens: ['nuts'] })
      .returning('id')
      .executeTakeFirstOrThrow();
    await connected()
      .insertInto('recipe_ingredients')
      .values(
        (['gluten', 'milk'] as const).map((allergen, position) => ({
          recipe_id: id,
          position,
          name: allergen,
          name_key: allergen,
          added_allergens: [allergen, 'nuts' as const],
        })),
      )
      .execute();

    await migrateDownBefore('add-allergens-of-each-ingredient', databaseUrl);

    const { added_allergens: added } = await connected()
      .selectFrom('recipes')
      .select('added_allergens')
      .executeTakeFirstOrThrow();
    expect(added.toSorted()).toEqual(['gluten', 'milk', 'nuts']);
  });

  // ADR-0018 § 5: before it, every recipe had an account and went with it.
  it('takes the public recipes back to private ones, without those that nobody has', async () => {
    await migrateUp(databaseUrl);
    await insertAccount(connected(), { id: 'ana-uid', alias: 'ana' });
    const recipe = { steps: ['Mezclar'], difficulty: 'easy' as const, published_at: new Date() };
    await connected()
      .insertInto('recipes')
      .values([
        { ...recipe, title: 'De Ana', account_id: 'ana-uid' },
        { ...recipe, title: 'De nadie', account_id: null },
      ])
      .execute();
    const titles = () => connected().selectFrom('recipes').select('title').execute();

    await migrateDownBefore('publish-recipes', databaseUrl);

    expect(await titles()).toEqual([{ title: 'De Ana' }]);
    await connected().deleteFrom('accounts').execute();
    expect(await titles()).toEqual([]);
  });

  it('applies again after going down', async () => {
    await migrateUp(databaseUrl);
    await migrateAllTheWayDown(databaseUrl);

    await migrateUp(databaseUrl);

    expect(await extensionNames(connected())).toEqual(WITH_THE_SEARCH_EXTENSIONS);
  });
});
