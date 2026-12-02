import type { Transaction } from 'kysely';

import type { Database } from '../../../shared/database/database.js';

/**
 * Keeps `key` in `alias_keys` for good, inside `transaction`, and says whether it did: `false` if the
 * key was already there, active, retired, or the key of a confusable alias (ADR-0013 § 6). The same
 * statement for the sign-up and the change of alias.
 *
 * `ON CONFLICT DO NOTHING` on the primary key: another transaction that inserts the same key waits
 * for this one to end, and then inserts nothing, so two people never get the same key. Nothing in the
 * API ever deletes a key, and a trigger of the table refuses it anyway.
 */
export async function reserveAliasKey(
  transaction: Transaction<Database>,
  key: string,
): Promise<boolean> {
  const row = await transaction
    .insertInto('alias_keys')
    .values({ key })
    .onConflict((conflict) => conflict.column('key').doNothing())
    .returning('key')
    .executeTakeFirst();
  return row !== undefined;
}
