import type { Kysely, Selectable, Transaction } from 'kysely';

import type { AccountsTable, Database } from '../../../shared/database/database.js';
import type {
  AccountSettings,
  AccountSettingsChanges,
  AccountSettingsStore,
  AccountSettingsTransaction,
} from '../../application/ports/account-settings-store.js';
import { reserveAliasKey } from './alias-keys.js';

/**
 * The columns of `accounts` that `/me` reads: never the id, the key or the ACC-1 choices. The flag of
 * the README account is read too, for the change of alias, and never leaves the use cases.
 */
const COLUMNS = [
  'alias',
  'alias_changed_at',
  'time_zone',
  'pending_time_zone',
  'pending_time_zone_starts_on',
  'onboarding_answer',
  'deletion_protected',
] as const;

type SettingsRow = Pick<Selectable<AccountsTable>, (typeof COLUMNS)[number]>;

/**
 * The row as the use cases see it. The table keeps the pending zone and its day both set or both
 * empty (`accounts_pending_time_zone_complete`); the day is the text `YYYY-MM-DD` of `pg` (T3).
 */
function settingsOf(row: SettingsRow | undefined): AccountSettings | undefined {
  if (row === undefined) return undefined;
  const { pending_time_zone: pendingZone, pending_time_zone_starts_on: startsOn } = row;
  return {
    alias: row.alias,
    aliasChangedAt: row.alias_changed_at,
    timeZone: {
      timeZone: row.time_zone,
      pending:
        pendingZone === null || startsOn === null ? null : { timeZone: pendingZone, startsOn },
    },
    onboardingAnswer: row.onboarding_answer,
    protected: row.deletion_protected,
  };
}

/**
 * The port of `/me` on the `accounts` table of Postgres (ADR-0004). Kysely sends every value as a
 * parameter, never inside the SQL, and every statement names the row of one account by its id.
 */
export class KyselyAccountSettingsStore implements AccountSettingsStore {
  constructor(private readonly db: Kysely<Database>) {}

  async read(id: string): Promise<AccountSettings | undefined> {
    return settingsOf(
      await this.db.selectFrom('accounts').select(COLUMNS).where('id', '=', id).executeTakeFirst(),
    );
  }

  /** Kysely commits when `work` resolves, and rolls back and rejects with its error otherwise. */
  inTransaction<T>(work: (transaction: AccountSettingsTransaction) => Promise<T>): Promise<T> {
    return this.db
      .transaction()
      .execute((transaction) => work(new KyselyAccountSettingsTransaction(transaction)));
  }
}

class KyselyAccountSettingsTransaction implements AccountSettingsTransaction {
  constructor(private readonly transaction: Transaction<Database>) {}

  async lock(id: string): Promise<AccountSettings | undefined> {
    // `FOR UPDATE` holds the row until the transaction ends: another change of the same account
    // waits here, and then reads what this one left (ADR-0013 § 7).
    return settingsOf(
      await this.transaction
        .selectFrom('accounts')
        .select(COLUMNS)
        .where('id', '=', id)
        .forUpdate()
        .executeTakeFirst(),
    );
  }

  reserveAliasKey(key: string): Promise<boolean> {
    return reserveAliasKey(this.transaction, key);
  }

  async update(
    id: string,
    { alias, timeZone, onboardingAnswer }: AccountSettingsChanges,
  ): Promise<void> {
    // A new alias points the account to its new key, which `reserveAliasKey` has just inserted, and
    // leaves the old one in `alias_keys`, retired (ADR-0013 § 6). A new zone writes its three columns
    // together, so the checks of the table always see the zone and its pending change as the domain
    // left them. `updated_at` moves by itself (T3).
    await this.transaction
      .updateTable('accounts')
      .set({
        ...(alias === undefined
          ? {}
          : { alias: alias.alias, alias_key: alias.key, alias_changed_at: alias.at }),
        ...(timeZone === undefined
          ? {}
          : {
              time_zone: timeZone.timeZone,
              pending_time_zone: timeZone.pending?.timeZone ?? null,
              pending_time_zone_starts_on: timeZone.pending?.startsOn ?? null,
            }),
        ...(onboardingAnswer === undefined ? {} : { onboarding_answer: onboardingAnswer }),
      })
      .where('id', '=', id)
      .execute();
  }
}
