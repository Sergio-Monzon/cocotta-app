import { once } from 'node:events';
import { createServer, type AddressInfo, type Socket } from 'node:net';

import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';

import { createDatabase } from '../../../src/shared/database/database.js';

/**
 * Accepts connections and never answers, like a database that does not respond. Closing it also
 * drops the connections it accepted, or `close()` would wait for them.
 */
async function listenWithoutAnswering(): Promise<{ url: string; close: () => Promise<void> }> {
  const sockets = new Set<Socket>();
  const server = createServer((socket) => {
    sockets.add(socket);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  return {
    url: `postgres://user:password@127.0.0.1:${String(port)}/unused`,
    close: async () => {
      for (const socket of sockets) socket.destroy();
      server.close();
      await once(server, 'close');
    },
  };
}

describe('createDatabase', () => {
  it('builds Postgres queries without connecting, and its type knows no tables yet', async () => {
    const db = createDatabase('postgres://user:password@127.0.0.1:1/unused');

    // @ts-expect-error A table that the database type does not declare must not compile.
    const query = db.selectFrom('table_that_does_not_exist').selectAll().compile();

    // The double quotes come from the Postgres dialect.
    expect(query.sql).toBe('select * from "table_that_does_not_exist"');
    await db.destroy();
  });

  it('gives up on a database that accepts the connection and never answers', async () => {
    const silent = await listenWithoutAnswering();
    const db = createDatabase(silent.url, { connectionTimeoutMillis: 200 });

    try {
      // Without a time limit, this query would wait forever, and so would the request behind it.
      await expect(sql`select 1`.execute(db)).rejects.toThrow(/timeout/);
    } finally {
      await db.destroy();
      await silent.close();
    }
  });
});
