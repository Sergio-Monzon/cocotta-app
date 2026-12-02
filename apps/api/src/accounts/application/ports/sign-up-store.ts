import type { InvitationState } from '@cocotta/domain';

// What the sign-up keeps, as its use case sees it (ADR-0004, ADR-0011): the invitations, the keys
// of the aliases and the accounts, in one transaction, and the count of D-CODEATTEMPTS outside it.
// Nothing here names Kysely or SQL, so `application` stays free of them.

/** Identifies the port before NestJS, which cannot see an interface at run time (ADR-0004). */
export const SIGN_UP_STORE = Symbol('SIGN_UP_STORE');

/** The row of a new account. */
export interface NewAccount {
  /** The uid that the API generated, which Identity Platform gets too (ADR-0011). */
  id: string;
  /** The stored form (ADR-0013). */
  alias: string;
  aliasKey: string;
  /** As `Intl` names it (D-TZ). */
  timeZone: string;
  /** The sign-up counts as a change of the alias (D-ALIASFIRST). */
  aliasChangedAt: Date;
}

/** What the sign-up does inside its transaction. Each step waits for the rows it locks. */
export interface SignUpTransaction {
  /**
   * Marks the invitation of `codeHash` as used at `now`, if it is not used, created at or before
   * `now`, not expired and not spent (D-INVITECODE, D-CODEATTEMPTS). Whether it did. Its row stays
   * locked until the transaction ends, so a second sign-up with the same code waits, and then finds
   * it used.
   */
  spendInvitation(codeHash: Uint8Array, now: Date): Promise<boolean>;
  /** The invitation of `codeHash`, to say why it could not be spent, or `undefined` if none. */
  findInvitation(codeHash: Uint8Array): Promise<InvitationState | undefined>;
  /**
   * Keeps the key of an alias for good (ADR-0013). `false` if the key is already there: an active
   * alias, a retired one, or one confusable with either. A second sign-up with the same key waits
   * for this transaction, and then finds it taken.
   */
  reserveAliasKey(key: string): Promise<boolean>;
  insertAccount(account: NewAccount): Promise<void>;
}

export interface SignUpStore {
  /**
   * Runs `work` in one transaction, and commits it once `work` resolves. If `work` rejects, rolls it
   * back and rejects with the same error. If the commit itself fails, rejects too: then `work` had
   * already resolved, which is how the sign-up tells the two apart.
   */
  inTransaction<T>(work: (transaction: SignUpTransaction) => Promise<T>): Promise<T>;
  /**
   * D-CODEATTEMPTS: one more sign-up with an email that already had an account, on the invitation
   * of `codeHash` if it is still not used. One statement that commits on its own, outside the
   * transaction that the sign-up rolled back, and never past 3. Returns the total, or `undefined` if
   * the invitation was used meanwhile.
   */
  countTakenEmailAttempt(codeHash: Uint8Array): Promise<number | undefined>;
}
