import type { AccountTimeZone, LocalDate, MarkFacts } from '@cocotta/domain';

/** What the marks need of an account. */
export interface CookingAccount {
  readonly timeZone: AccountTimeZone;
  /** Whether it answered «Cocino a diario» (PO-18). */
  readonly cooksDaily: boolean;
}

/** Which mark, of which account: there is one that counts, at most (PO-22.1). */
export interface MarkKey {
  readonly accountId: string;
  readonly recipeId: string;
  readonly day: LocalDate;
}

/** What one change of the marks of an account can do, all of it at once or nothing. */
export interface MarkTransaction {
  /**
   * The account, or nothing if it is gone. Another change of its marks waits here until this one ends,
   * so that two at once never pass the same check.
   */
  lock(accountId: string): Promise<CookingAccount | undefined>;
  /** Whether the recipe is public, or of the account. */
  canSee(accountId: string, recipeId: string): Promise<boolean>;
  /** What the other marks of the account say, on `key.day`, whose week starts on `weekStart`. */
  facts(key: MarkKey, weekStart: LocalDate): Promise<Omit<MarkFacts, 'cooksDaily'>>;
  add(key: MarkKey, at: Date): Promise<void>;
  /** Its row stays, because it still counts for the marks of the day. Without a mark, does nothing. */
  withdraw(key: MarkKey, at: Date): Promise<void>;
}

/** The marks of each account (ADR-0021). Every method takes it, so nobody reaches those of another. */
export interface MarkStore {
  account(accountId: string): Promise<CookingAccount | undefined>;
  /** Whether there is a mark that was not withdrawn. */
  isMarked(key: MarkKey): Promise<boolean>;
  inTransaction<T>(work: (transaction: MarkTransaction) => Promise<T>): Promise<T>;
}

export const MARK_STORE = Symbol('MARK_STORE');
