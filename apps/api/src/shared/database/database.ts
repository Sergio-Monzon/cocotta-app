import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';

/**
 * The tables Kysely knows about. There are no product tables yet, so a query against any table does
 * not compile. Each table joins this type together with the migration that creates it.
 */
export type Database = object;

/** The pool opens connections on the first query. Call `destroy()` to close them. */
export function createDatabase(connectionString: string): Kysely<Database> {
  const pool = new Pool({ connectionString });
  // Postgres can drop a connection while it sits idle, for example when it restarts. `pg` reports
  // that here and discards the connection, so the next query opens a new one. Without a listener,
  // the `error` event would crash the whole process.
  pool.on('error', (error) => {
    console.error(`Lost an idle database connection: ${error.message}`);
  });
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}
