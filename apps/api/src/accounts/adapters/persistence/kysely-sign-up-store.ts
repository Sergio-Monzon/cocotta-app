import { MAX_TAKEN_EMAIL_ATTEMPTS, type InvitationState } from '@cocotta/domain';
import type { Kysely, Transaction } from 'kysely';

import type { Database } from '../../../shared/database/database.js';
import type {
  NewAccount,
  SignUpStore,
  SignUpTransaction,
} from '../../application/ports/sign-up-store.js';

/**
 * The port of the sign-up on the tables `invitations`, `alias_keys` and `accounts` of Postgres
 * (ADR-0004, ADR-0011). Kysely sends every value as a parameter, never inside the SQL.
 */
export class KyselySignUpStore implements SignUpStore {
  constructor(private readonly db: Kysely<Database>) {}

  /**
   * Kysely commits when `work` resolves, and rolls back and rejects with its error when it rejects.
   * A commit that fails rejects with the error of `pg`, which the use case never passes on.
   */
  inTransaction<T>(work: (transaction: SignUpTransaction) => Promise<T>): Promise<T> {
    return this.db
      .transaction()
      .execute((transaction) => work(new KyselySignUpTransaction(transaction)));
  }

  async countTakenEmailAttempt(codeHash: Uint8Array): Promise<number | undefined> {
    // One statement, on the pool and outside any transaction, so it commits on its own. `least`
    // keeps the count at 3 when two attempts arrive at once, as the check of the table asks
    // (`invitations_taken_email_attempts_range`), and the answer still says the code is spent.
    const row = await this.db
      .updateTable('invitations')
      .set((eb) => ({
        taken_email_attempts: eb.fn<number>('least', [
          eb('taken_email_attempts', '+', 1),
          eb.val(MAX_TAKEN_EMAIL_ATTEMPTS),
        ]),
      }))
      .where('code_hash', '=', Buffer.from(codeHash))
      .where('used_at', 'is', null)
      .returning('taken_email_attempts')
      .executeTakeFirst();
    return row?.taken_email_attempts;
  }
}

class KyselySignUpTransaction implements SignUpTransaction {
  constructor(private readonly transaction: Transaction<Database>) {}

  async spendInvitation(codeHash: Uint8Array, now: Date): Promise<boolean> {
    // `UPDATE` locks the row: a second sign-up with the same code waits here until this transaction
    // ends, and then finds it used. `created_at <= now` keeps the check `invitations_used_in_time`
    // from failing when the clock of the script that created the code runs ahead of the API's (T4).
    const result = await this.transaction
      .updateTable('invitations')
      .set({ used_at: now })
      .where('code_hash', '=', Buffer.from(codeHash))
      .where('used_at', 'is', null)
      .where('taken_email_attempts', '<', MAX_TAKEN_EMAIL_ATTEMPTS)
      .where('created_at', '<=', now)
      .where('expires_at', '>', now)
      .executeTakeFirstOrThrow();
    return result.numUpdatedRows > 0n;
  }

  async findInvitation(codeHash: Uint8Array): Promise<InvitationState | undefined> {
    const row = await this.transaction
      .selectFrom('invitations')
      .select(['expires_at', 'used_at', 'taken_email_attempts'])
      .where('code_hash', '=', Buffer.from(codeHash))
      .executeTakeFirst();
    return (
      row && {
        expiresAt: row.expires_at,
        usedAt: row.used_at,
        takenEmailAttempts: row.taken_email_attempts,
      }
    );
  }

  async reserveAliasKey(key: string): Promise<boolean> {
    // On the primary key of `alias_keys`. A second sign-up with the same key waits for this
    // transaction to end, and then inserts nothing (ADR-0013 § 6).
    const row = await this.transaction
      .insertInto('alias_keys')
      .values({ key })
      .onConflict((conflict) => conflict.column('key').doNothing())
      .returning('key')
      .executeTakeFirst();
    return row !== undefined;
  }

  async insertAccount({
    id,
    alias,
    aliasKey,
    timeZone,
    aliasChangedAt,
  }: NewAccount): Promise<void> {
    await this.transaction
      .insertInto('accounts')
      .values({
        id,
        alias,
        alias_key: aliasKey,
        time_zone: timeZone,
        alias_changed_at: aliasChangedAt,
      })
      .execute();
  }
}
