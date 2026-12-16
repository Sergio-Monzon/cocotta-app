import { Test, type TestingModule } from '@nestjs/testing';
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Kysely } from 'kysely';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { createDatabase, type Database } from '../../../src/shared/database/database.js';
import { DATABASE, DatabaseModule } from '../../../src/shared/database/database.module.js';
import { createEmptyDatabase, startPostgres } from '../support/postgres.js';

describe('DatabaseModule, on a real Postgres', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let moduleRef: TestingModule | undefined;
  let observer: Kysely<Database> | undefined;

  beforeAll(async () => {
    container = await startPostgres();
  });

  afterEach(async () => {
    await moduleRef?.close();
    moduleRef = undefined;
    await observer?.destroy();
    observer = undefined;
  });

  afterAll(async () => {
    await container?.stop();
  });

  /** Connections to `database` other than the one that asks, as Postgres sees them. */
  async function connectionsTo(database: string, db: Kysely<Database>): Promise<number> {
    const { rows } = await sql<{ count: string }>`
      select count(*) as count from pg_stat_activity
      where datname = ${database} and pid <> pg_backend_pid()
    `.execute(db);
    return Number(rows[0]?.count);
  }

  it('connects to the database of its URL, and closes every connection when the app does', async () => {
    if (container === undefined) throw new Error('No container: beforeAll did not finish.');
    const name = 'database_module';
    const url = await createEmptyDatabase(container, name);
    moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule.forRoot(url)],
    }).compile();
    await moduleRef.init();
    const db = moduleRef.get<Kysely<Database>>(DATABASE);
    observer = createDatabase(container.getConnectionUri());

    const { rows } = await sql<{ name: string }>`select current_database() as name`.execute(db);
    expect(rows).toEqual([{ name }]);
    expect(await connectionsTo(name, observer)).toBe(1);

    await moduleRef.close();
    moduleRef = undefined;

    // Each connection is a Postgres process, which ends a moment after the pool lets it go.
    const open = observer;
    await vi.waitFor(async () => {
      expect(await connectionsTo(name, open)).toBe(0);
    });
  });
});
