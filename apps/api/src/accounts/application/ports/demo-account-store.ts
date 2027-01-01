// The rows of the demo accounts, for the script of T9. It runs again and again, so it first asks
// what is there, and only adds what is missing.

/**
 * - `present`: the account has its row.
 * - `alias-unavailable`: no row, and the key of its alias is taken, retired or by someone else, as
 *   after the account was deleted. It can never have that alias again (ADR-0013).
 * - `absent`: neither: the script can create it.
 */
export type DemoAccountRow = 'present' | 'alias-unavailable' | 'absent';

/** A new row of `accounts`, as the script writes it. */
export interface NewDemoAccount {
  id: string;
  alias: string;
  aliasKey: string;
  timeZone: string;
  /** The creation counts as a change of alias (D-ALIASFIRST). */
  aliasChangedAt: Date;
  /** Only the README account: it cannot be deleted, and its alias cannot change (D-DELETE, D1). */
  protected: boolean;
}

export interface DemoAccountStore {
  find(id: string, aliasKey: string): Promise<DemoAccountRow>;
  /**
   * Keeps the key of the alias and inserts the row, in one transaction. `false`, with nothing
   * written, if another transaction took the key first.
   */
  insert(account: NewDemoAccount): Promise<boolean>;
  /**
   * Puts the row of the README account back as the script created it (D2): the zone, with no change
   * waiting, no answer of 17a and no choices of ACC-1, and protected. It deletes its marks, also the
   * withdrawn ones, which use up the 15 of the day (ADR-0021). The alias does not change: it cannot
   * (D1), and the old one would be retired anyway.
   */
  restore(id: string, timeZone: string): Promise<void>;
}
