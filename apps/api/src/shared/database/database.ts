import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';

/**
 * The tables Kysely knows about. There are no product tables yet, so a query against any table does
 * not compile. Each table joins this type together with the migration that creates it.
 */
export type Database = object;

/** The pool opens connections on the first query. Call `destroy()` to close them. */
export function createDatabase(connectionString: string): Kysely<Database> {
  return new Kysely<Database>({
    dialect: new PostgresDialect({ pool: new Pool({ connectionString }) }),
  });
}
