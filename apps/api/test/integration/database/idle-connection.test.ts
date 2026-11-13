import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql } from 'kysely';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { createDatabase } from '../../../src/shared/database/database.js';
import { startPostgres } from '../support/postgres.js';

describe('createDatabase, when Postgres drops an idle connection', () => {
  let container: StartedPostgreSqlContainer | undefined;

  beforeAll(async () => {
    container = await startPostgres();
  });

  afterAll(async () => {
    await container?.stop();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reports it without crashing the process, and the next query reconnects', async () => {
    if (container === undefined) throw new Error('No container: beforeAll did not finish.');
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const db = createDatabase(container.getConnectionUri());
    const admin = createDatabase(container.getConnectionUri());

    try {
      const { rows } = await sql<{ pid: number }>`
        select pg_backend_pid() as pid
      `.execute(db);
      await sql`select pg_terminate_backend(${rows[0]?.pid})`.execute(admin);

      await vi.waitFor(
        () => {
          expect(report).toHaveBeenCalledOnce();
        },
        { timeout: 5000 },
      );

      const again = await sql<{ alive: number }>`select 1 as alive`.execute(db);
      expect(again.rows[0]?.alive).toBe(1);
    } finally {
      await admin.destroy();
      await db.destroy();
    }
  });
});
