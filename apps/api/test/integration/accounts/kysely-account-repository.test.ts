import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { KyselyAccountRepository } from '../../../src/accounts/adapters/persistence/kysely-account-repository.js';
import type { Database } from '../../../src/shared/database/database.js';
import { insertAccount } from '../support/accounts.js';
import { createMigratedDatabase, startPostgres } from '../support/postgres.js';

const ANA = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';

describe('KyselyAccountRepository, on a real Postgres', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let database: Kysely<Database> | undefined;

  function repository(): KyselyAccountRepository {
    if (database === undefined) throw new Error('No database: beforeAll did not finish.');
    return new KyselyAccountRepository(database);
  }

  beforeAll(async () => {
    container = await startPostgres();
    database = await createMigratedDatabase(container, 'account_repository');
    await insertAccount(database, { id: ANA, alias: 'ana' });
  });

  afterAll(async () => {
    await database?.destroy();
    await container?.stop();
  });

  it('finds the account of a uid that has one', async () => {
    await expect(repository().exists(ANA)).resolves.toBe(true);
  });

  it('finds none for a uid with no row', async () => {
    await expect(repository().exists('0b9d2c4e-1f3a-4d5b-8c6e-7a9f0e1d2c3b')).resolves.toBe(false);
  });

  // The guard looks up the uid of any token that Identity Platform accepts, also one of a user made
  // by hand in the console, which no row could have. That has to find nothing, never fail (T3).
  it.each([
    ['longer than any id of the table', 'x'.repeat(300)],
    ['empty', ''],
    ['with what SQL would read as syntax', `' or '1'='1`],
    ['with the wildcards of LIKE', '%'],
    ['that differs only in case', ANA.toUpperCase()],
  ])('finds none, rather than failing, for a uid %s', async (_name, uid) => {
    await expect(repository().exists(uid)).resolves.toBe(false);
  });
});
