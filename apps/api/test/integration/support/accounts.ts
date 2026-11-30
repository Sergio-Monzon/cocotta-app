import type { Kysely } from 'kysely';

import type { Database } from '../../../src/shared/database/database.js';

/**
 * The row of an account, as the sign-up will write it (T7), with its alias as its own key: any text
 * will do as a key, because the domain computes the real ones (ADR-0013). The alias has to fit the
 * form that the table checks, from 3 to 24 of `a-z`, digits, `_`, `.` and `ñ`.
 */
export async function insertAccount(
  db: Kysely<Database>,
  { id, alias }: { id: string; alias: string },
): Promise<void> {
  await db.insertInto('alias_keys').values({ key: alias }).execute();
  await db
    .insertInto('accounts')
    .values({
      id,
      alias,
      alias_key: alias,
      alias_changed_at: new Date('2026-11-30T09:00:00Z'),
      time_zone: 'Europe/Madrid',
    })
    .execute();
}
