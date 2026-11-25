import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createDatabase, type Database } from '../../../src/shared/database/database.js';
import {
  runSeedCommand,
  runSeeds,
  type SeedOutput,
} from '../../../src/shared/database/seed-runner.js';
import {
  createEmptyDatabase,
  DEMO_SEEDS_FOLDER,
  migrateUp,
  rowCounts,
  seedFixture,
  startPostgres,
} from '../support/postgres.js';

type RowCounts = Record<string, number>;

function recordingOutput(): SeedOutput & { text(): string } {
  const lines: string[] = [];
  return {
    log: (message) => lines.push(message),
    error: (message) => lines.push(message),
    text: () => lines.join('\n'),
  };
}

async function withDatabase<T>(
  databaseUrl: string,
  query: (db: Kysely<Database>) => Promise<T>,
): Promise<T> {
  const db = createDatabase(databaseUrl);
  try {
    return await query(db);
  } finally {
    await db.destroy();
  }
}

describe('demo seed runner, on a real Postgres', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let databases = 0;

  beforeAll(async () => {
    container = await startPostgres();
  });

  afterAll(async () => {
    await container?.stop();
  });

  async function emptyDatabase(): Promise<string> {
    if (container === undefined) throw new Error('No container: beforeAll did not finish.');
    databases += 1;
    return createEmptyDatabase(container, `seeds_${String(databases)}`);
  }

  async function countsAfterTwoRuns(
    databaseUrl: string,
    folder: string,
  ): Promise<[RowCounts, RowCounts]> {
    await runSeeds({ connectionString: databaseUrl, folder });
    const first = await withDatabase(databaseUrl, rowCounts);
    await runSeeds({ connectionString: databaseUrl, folder });
    const second = await withDatabase(databaseUrl, rowCounts);
    return [first, second];
  }

  it('applies the .sql files in name order and ignores the rest', async () => {
    const databaseUrl = await emptyDatabase();

    const applied = await runSeeds({
      connectionString: databaseUrl,
      folder: seedFixture('ordered'),
    });

    expect(applied).toEqual(['01-create-dishes.sql', '02-needs-the-table.sql']);
    const { rows } = await withDatabase(databaseUrl, (db) =>
      sql<{ name: string }>`select name from fixture_dishes order by name`.execute(db),
    );
    expect(rows).toEqual([{ name: 'gazpacho' }, { name: 'tortilla' }]);
  });

  it('leaves nothing applied when a file fails, and names that file', async () => {
    const databaseUrl = await emptyDatabase();

    await expect(
      runSeeds({ connectionString: databaseUrl, folder: seedFixture('broken') }),
    ).rejects.toThrow(/02-sql-error\.sql/);

    // `01-valid.sql` ran first and worked. Its table disappears with the rollback.
    expect(await withDatabase(databaseUrl, rowCounts)).toEqual({});
  });

  // ADR-0004: a COMMIT inside a file would end the runner's transaction, and what ran before it would
  // stay although a later file fails. The runner refuses the folder before it applies anything.
  it('refuses a file that controls the transaction, names it and applies nothing', async () => {
    const databaseUrl = await emptyDatabase();

    await expect(
      runSeeds({ connectionString: databaseUrl, folder: seedFixture('commit-inside') }),
    ).rejects.toThrow(/01-commits\.sql.*COMMIT/);

    expect(await withDatabase(databaseUrl, rowCounts)).toEqual({});
  });

  it('exits with 0 and changes nothing when the folder has no .sql files', async () => {
    const databaseUrl = await emptyDatabase();
    const output = recordingOutput();

    const exitCode = await runSeedCommand(
      [seedFixture('no-sql')],
      { DATABASE_URL: databaseUrl },
      output,
    );

    expect(exitCode).toBe(0);
    expect(output.text()).toContain('No .sql files');
    expect(await withDatabase(databaseUrl, rowCounts)).toEqual({});
  });

  it('exits with 0 and says which files it applied', async () => {
    const databaseUrl = await emptyDatabase();
    const output = recordingOutput();

    const exitCode = await runSeedCommand(
      [seedFixture('ordered')],
      { DATABASE_URL: databaseUrl },
      output,
    );

    expect(exitCode).toBe(0);
    expect(output.text()).toContain('01-create-dishes.sql');
    expect(output.text()).toContain('02-needs-the-table.sql');
  });

  it('exits with 1 and says which file failed', async () => {
    const databaseUrl = await emptyDatabase();
    const output = recordingOutput();

    const exitCode = await runSeedCommand(
      [seedFixture('broken')],
      { DATABASE_URL: databaseUrl },
      output,
    );

    expect(exitCode).toBe(1);
    expect(output.text()).toContain('02-sql-error.sql');
    expect(await withDatabase(databaseUrl, rowCounts)).toEqual({});
  });

  it('exits with 1 when the folder does not exist, rather than look like an empty one', async () => {
    const databaseUrl = await emptyDatabase();
    const output = recordingOutput();

    const exitCode = await runSeedCommand(
      [seedFixture('folder-that-does-not-exist')],
      { DATABASE_URL: databaseUrl },
      output,
    );

    expect(exitCode).toBe(1);
    expect(output.text()).toContain('folder-that-does-not-exist');
  });

  it('exits with 1 without DATABASE_URL or without a folder', async () => {
    const databaseUrl = await emptyDatabase();

    expect(await runSeedCommand([seedFixture('no-sql')], {}, recordingOutput())).toBe(1);
    expect(await runSeedCommand([], { DATABASE_URL: databaseUrl }, recordingOutput())).toBe(1);
  });

  it('exits with 1 without printing the password when the database is unreachable', async () => {
    const output = recordingOutput();

    const exitCode = await runSeedCommand(
      [seedFixture('ordered')],
      { DATABASE_URL: 'postgres://user:secret-password@127.0.0.1:1/unreachable' },
      output,
    );

    expect(exitCode).toBe(1);
    expect(output.text()).not.toContain('secret-password');
  });

  // Compose runs this folder on every `up`, so a second run must change nothing (ADR-0004).
  it('the real demo folder is safe to run on every up', async () => {
    const databaseUrl = await emptyDatabase();
    await migrateUp(databaseUrl);

    const [first, second] = await countsAfterTwoRuns(databaseUrl, DEMO_SEEDS_FOLDER);

    expect(second).toEqual(first);
  });

  it('that check notices a seed that adds rows on each run', async () => {
    const databaseUrl = await emptyDatabase();

    const [first, second] = await countsAfterTwoRuns(databaseUrl, seedFixture('not-idempotent'));

    expect(first).toEqual({ fixture_notes: 1 });
    expect(second).toEqual({ fixture_notes: 2 });
  });
});
