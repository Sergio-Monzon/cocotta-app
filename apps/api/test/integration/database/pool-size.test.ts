import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createDatabase } from '../../../src/shared/database/database.js';
import { startPostgres } from '../support/postgres.js';

describe('createDatabase, with more queries at once than its pool holds', () => {
  let container: StartedPostgreSqlContainer | undefined;

  beforeAll(async () => {
    container = await startPostgres();
  });

  afterAll(async () => {
    await container?.stop();
  });

  it('opens at most 5 connections, and the other queries wait for one of them', async () => {
    if (container === undefined) throw new Error('No container: beforeAll did not finish.');
    const db = createDatabase(container.getConnectionUri());

    try {
      // Each query holds its connection for a moment, so the 10 overlap. Every connection is a
      // separate Postgres process, and its number tells them apart.
      const pids = await Promise.all(
        Array.from({ length: 10 }, async () => {
          const { rows } = await sql<{ pid: number }>`
            select pg_backend_pid() as pid, pg_sleep(0.2)
          `.execute(db);
          return rows[0]?.pid;
        }),
      );

      expect(pids).not.toContain(undefined);
      expect(new Set(pids).size).toBe(5);
    } finally {
      await db.destroy();
    }
  });
});
