import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, expectTypeOf, it } from 'vitest';

import type { Database } from '../../../src/shared/database/database.js';
import { createMigratedDatabase, startPostgres } from '../support/postgres.js';

/**
 * Every table and column that the `Database` type declares. `satisfies` refuses a table or a column
 * that the type does not have, and the check below refuses a list that leaves one out, so this list
 * is the type, written where a test can read it.
 */
const COLUMNS = {
  accounts: [
    'accessibility_preferences',
    'alias',
    'alias_changed_at',
    'alias_key',
    'avatar_drawing',
    'created_at',
    'deletion_protected',
    'id',
    'onboarding_answer',
    'pending_time_zone',
    'pending_time_zone_starts_on',
    'photo_key',
    'time_zone',
    'updated_at',
  ],
  alias_keys: ['key'],
  collection_recipes: ['added_at', 'collection_id', 'recipe_id'],
  collections: [
    'account_id',
    'cover_recipe_id',
    'created_at',
    'description',
    'id',
    'is_public',
    'name',
  ],
  discarded_photos: ['delete_after', 'key'],
  ingredient_names: ['ingredient_id', 'key', 'name'],
  ingredients: ['contains', 'id', 'may_contain', 'name'],
  invitations: ['code_hash', 'created_at', 'expires_at', 'taken_email_attempts', 'used_at'],
  recipe_former_cooks: ['people', 'recipe_id'],
  recipe_marks: ['account_id', 'created_at', 'day', 'id', 'recipe_id', 'withdrawn_at'],
  recipe_ingredients: [
    'added_allergens',
    'ingredient_id',
    'name',
    'name_key',
    'note',
    'position',
    'quantity',
    'recipe_id',
    'unit',
  ],
  photo_uploads: ['account_id', 'uploaded_at'],
  public_collection_recipes: ['added_at', 'collection_id', 'is_cover', 'recipe_id'],
  public_collections: ['alias', 'created_at', 'description', 'id', 'name'],
  public_profiles: ['alias', 'avatar_drawing', 'photo_key', 'recipe_count'],
  public_recipe_ingredients: [
    'added_allergens',
    'contains',
    'linked',
    'may_contain',
    'name',
    'note',
    'position',
    'quantity',
    'recipe_id',
    'unit',
  ],
  // No account and no date of its own: what is not here can never be shown (ADR-0018).
  public_recipes: [
    'active_minutes',
    'added_allergens',
    'alias',
    'difficulty',
    'id',
    'photo_alt',
    'photo_key',
    'published_at',
    'servings',
    'steps',
    'title',
    'total_minutes',
  ],
  recipes: [
    'account_id',
    'active_minutes',
    'added_allergens',
    'created_at',
    'difficulty',
    'id',
    'photo_alt',
    'photo_key',
    'published_at',
    'servings',
    'steps',
    'title',
    'total_minutes',
    'updated_at',
  ],
} as const satisfies { [Table in keyof Database]: readonly (keyof Database[Table])[] };

/** The columns of the type that the list above leaves out, which must be none. */
type Unlisted = {
  [Table in keyof Database]: Exclude<keyof Database[Table], (typeof COLUMNS)[Table][number]>;
}[keyof Database];

// M0 left this open (T4): a table that a migration creates and the type does not declare cannot be
// queried without a cast, and a column that the type declares and the table lacks fails only when
// a query runs. This compares the two.
describe('the Database type and the migrated schema', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let db: Kysely<Database> | undefined;

  beforeAll(async () => {
    container = await startPostgres();
    db = await createMigratedDatabase(container, 'schema');
  });

  afterAll(async () => {
    await db?.destroy();
    await container?.stop();
  });

  it('lists every column of the type', () => {
    expectTypeOf<Unlisted>().toBeNever();
  });

  it('declares exactly the tables and columns that the migrations create', async () => {
    if (db === undefined) throw new Error('No database: beforeAll did not finish.');

    const { rows } = await sql<{ table_name: string; column_name: string }>`
      select table_name, column_name from information_schema.columns
      where table_schema = 'public' and table_name <> 'pgmigrations'
      order by table_name collate "C", column_name collate "C"
    `.execute(db);
    const schema: Record<string, string[]> = {};
    for (const { table_name: table, column_name: column } of rows) {
      (schema[table] ??= []).push(column);
    }

    expect(schema).toEqual(COLUMNS);
  });
});
