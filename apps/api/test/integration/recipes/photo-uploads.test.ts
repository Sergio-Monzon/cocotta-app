import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { KyselyPhotoUploads } from '../../../src/recipes/adapters/persistence/kysely-photo-uploads.js';
import type { Database } from '../../../src/shared/database/database.js';
import { insertAccount } from '../support/accounts.js';
import { createMigratedDatabase, startPostgres } from '../support/postgres.js';

// The photos that each account stored, for its quota of a day (D-RATELIMIT, ADR-0017).
describe('the photo uploads, on a real Postgres', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let database: Kysely<Database> | undefined;

  function db(): Kysely<Database> {
    if (database === undefined) throw new Error('No database: beforeAll did not finish.');
    return database;
  }

  beforeAll(async () => {
    container = await startPostgres();
    database = await createMigratedDatabase(container, 'photo_uploads');
    await insertAccount(database, { id: 'ana', alias: 'ana' });
    await insertAccount(database, { id: 'bea', alias: 'bea' });
  });

  afterAll(async () => {
    await database?.destroy();
    await container?.stop();
  });

  it('counts those of the last day, and forgets the older ones of the account as it notes one', async () => {
    const uploads = new KyselyPhotoUploads(db());
    await db()
      .insertInto('photo_uploads')
      .values([
        { account_id: 'ana', uploaded_at: sql<Date>`now() - interval '25 hours'` },
        { account_id: 'bea', uploaded_at: sql<Date>`now() - interval '25 hours'` },
      ])
      .execute();
    expect(await uploads.inLastDay('ana')).toEqual([]);

    await uploads.record('ana');
    await uploads.record('ana');

    const counting = await uploads.inLastDay('ana');
    expect(counting).toHaveLength(2);
    for (const seconds of counting) expect(seconds).toBeGreaterThan(86_300);
    expect(counting[0]).toBeLessThanOrEqual(counting[1] ?? 0);
    expect(await uploads.inLastDay('bea')).toEqual([]);
    const left = await db().selectFrom('photo_uploads').select('account_id').execute();
    expect(left.map(({ account_id: account }) => account).sort()).toEqual(['ana', 'ana', 'bea']);
  });

  it('goes with its account', async () => {
    await db().deleteFrom('accounts').where('id', '=', 'ana').execute();
    expect(await new KyselyPhotoUploads(db()).inLastDay('ana')).toEqual([]);
  });
});
