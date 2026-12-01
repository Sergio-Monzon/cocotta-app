import type { Kysely } from 'kysely';

import type { Database } from '../../../shared/database/database.js';
import type { AccountRepository } from '../../application/ports/account-repository.js';

/** The port on the `accounts` table of Postgres (ADR-0004). */
export class KyselyAccountRepository implements AccountRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async exists(id: string): Promise<boolean> {
    // `id` is `text`, not `uuid`, so any uid is a value that the query can compare, and one with no
    // row finds nothing (T3). Kysely sends it as a parameter, never inside the SQL.
    const row = await this.db
      .selectFrom('accounts')
      .select('id')
      .where('id', '=', id)
      .executeTakeFirst();
    return row !== undefined;
  }
}
