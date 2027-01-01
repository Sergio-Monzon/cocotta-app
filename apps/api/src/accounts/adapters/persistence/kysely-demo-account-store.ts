import type { Kysely } from 'kysely';

import type { Database } from '../../../shared/database/database.js';
import type {
  DemoAccountRow,
  DemoAccountStore,
  NewDemoAccount,
} from '../../application/ports/demo-account-store.js';
import { reserveAliasKey } from './alias-keys.js';

/** The port of the demo accounts script on `accounts`, `alias_keys` and `recipe_marks` of Postgres (T9). */
export class KyselyDemoAccountStore implements DemoAccountStore {
  constructor(private readonly db: Kysely<Database>) {}

  async find(id: string, aliasKey: string): Promise<DemoAccountRow> {
    const account = await this.db
      .selectFrom('accounts')
      .select('id')
      .where('id', '=', id)
      .executeTakeFirst();
    if (account !== undefined) return 'present';
    const key = await this.db
      .selectFrom('alias_keys')
      .select('key')
      .where('key', '=', aliasKey)
      .executeTakeFirst();
    return key === undefined ? 'absent' : 'alias-unavailable';
  }

  insert(account: NewDemoAccount): Promise<boolean> {
    // The same statement as the sign-up for the key (ADR-0013 § 6): if another transaction takes it
    // first, nothing is written, and the account is reported as unavailable.
    return this.db.transaction().execute(async (transaction) => {
      if (!(await reserveAliasKey(transaction, account.aliasKey))) return false;
      await transaction
        .insertInto('accounts')
        .values({
          id: account.id,
          alias: account.alias,
          alias_key: account.aliasKey,
          alias_changed_at: account.aliasChangedAt,
          time_zone: account.timeZone,
          deletion_protected: account.protected,
        })
        .execute();
      return true;
    });
  }

  restore(id: string, timeZone: string): Promise<void> {
    return this.db.transaction().execute(async (transaction) => {
      // The row first: a visitor who is marking a recipe holds it until their mark is there.
      await transaction
        .updateTable('accounts')
        .set({
          time_zone: timeZone,
          pending_time_zone: null,
          pending_time_zone_starts_on: null,
          onboarding_answer: null,
          accessibility_preferences: null,
          deletion_protected: true,
        })
        .where('id', '=', id)
        .execute();
      await transaction.deleteFrom('recipe_marks').where('account_id', '=', id).execute();
    });
  }
}
