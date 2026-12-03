import type { AccountTimeZone } from '@cocotta/domain';

// What `/me` reads and changes of an account, as its use cases see it (ADR-0004, ADR-0011): its
// alias, its time zone and the answer of the onboarding. Each change goes through a transaction
// that locks the row first, so that two of them on the same account wait for each other. Nothing
// here names Kysely or SQL, so `application` stays free of them.

/** Identifies the port before NestJS, which cannot see an interface at run time (ADR-0004). */
export const ACCOUNT_SETTINGS_STORE = Symbol('ACCOUNT_SETTINGS_STORE');

/** The two answers of 17a (D-ONBOARDING, G2 § 4). */
export type OnboardingAnswer = 'gusto' | 'diario';

/** An account as `/me` sees it. Never its id, which the caller already has, nor its alias key. */
export interface AccountSettings {
  /** The stored form (ADR-0013). */
  alias: string;
  /** The last change of alias, or the sign-up (D-ALIASFIRST). */
  aliasChangedAt: Date;
  /** As stored: a pending change may already be in force (`settleTimeZone`). */
  timeZone: AccountTimeZone;
  onboardingAnswer: OnboardingAnswer | null;
  /**
   * The README account, which anyone may use: its alias never changes (D-READMEALIAS), and nothing
   * deletes it (D-DELETE). The column is `deletion_protected`. Never shown in `GET /me`.
   */
  protected: boolean;
}

/** A new alias, in its stored form and with its key, kept from `at` (ADR-0013 § 7). */
export interface NewAlias {
  alias: string;
  key: string;
  at: Date;
}

/** What a change writes. A field that is missing stays as it was. */
export interface AccountSettingsChanges {
  /** Points the account to a new key. The old one stays in the table of keys, retired. */
  alias?: NewAlias;
  timeZone?: AccountTimeZone;
  onboardingAnswer?: OnboardingAnswer;
}

/** What a change of `/me` does inside its transaction. */
export interface AccountSettingsTransaction {
  /**
   * Reads the account of `id`, and locks its row until the transaction ends: a second change of the
   * same account waits here, and then reads what the first one left. `undefined` if it has no row,
   * as when it was deleted after the guard let the request through.
   */
  lock(id: string): Promise<AccountSettings | undefined>;
  /**
   * Keeps the key of an alias for good, as the sign-up does (ADR-0013 § 6). `false` if the key is
   * already there: an active alias, a retired one, or one confusable with either, this account's
   * own too. Another transaction that wants the same key waits for this one to end, and then finds
   * it taken. Nothing is ever taken out of that table.
   */
  reserveAliasKey(key: string): Promise<boolean>;
  /** Writes `changes` to the row of `id`, and to no other. */
  update(id: string, changes: AccountSettingsChanges): Promise<void>;
}

export interface AccountSettingsStore {
  /** The account of `id`, with no lock, or `undefined` if it has no row. */
  read(id: string): Promise<AccountSettings | undefined>;
  /**
   * Runs `work` in one transaction, and commits it once `work` resolves. If `work` rejects, rolls it
   * back and rejects with the same error.
   */
  inTransaction<T>(work: (transaction: AccountSettingsTransaction) => Promise<T>): Promise<T>;
}
