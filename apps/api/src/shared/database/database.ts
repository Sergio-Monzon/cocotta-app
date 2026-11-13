import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';

/**
 * The tables Kysely knows about. There are no product tables yet, so a query against any table does
 * not compile. Each table joins this type together with the migration that creates it.
 */
export type Database = object;

// Neon's free plan suspends the database when nobody uses it, and it needs a few seconds to wake.
// This gives it time, and still fails a query that would otherwise wait forever on a database that
// does not answer.
const CONNECTION_TIMEOUT_MILLIS = 10_000;

// Cloud Run runs at most 3 instances of the API, so the demo never opens more than 15 connections.
const MAX_CONNECTIONS = 5;

/**
 * The pool opens connections on the first query. Call `destroy()` to close them. The tests shorten
 * the time limit, so that they do not wait 10 seconds for a database that never answers.
 */
export function createDatabase(
  connectionString: string,
  {
    connectionTimeoutMillis = CONNECTION_TIMEOUT_MILLIS,
  }: { connectionTimeoutMillis?: number } = {},
): Kysely<Database> {
  const pool = new Pool({ connectionString, connectionTimeoutMillis, max: MAX_CONNECTIONS });
  // Postgres can drop a connection while it sits idle, for example when it restarts. `pg` reports
  // that here and discards the connection, so the next query opens a new one. Without a listener,
  // the `error` event would crash the whole process.
  pool.on('error', (error) => {
    console.error(`Lost an idle database connection: ${error.message}`);
  });
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}
