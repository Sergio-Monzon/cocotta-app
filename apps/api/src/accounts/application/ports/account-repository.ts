// The accounts of Cocotta, as the use cases see them (ADR-0004): one row per account, whose id is the
// uid of its user in Identity Platform (ADR-0011). Today only the guard uses it; the endpoints of T7
// add what they need.

/** Identifies the port before NestJS, which cannot see an interface at run time (ADR-0004). */
export const ACCOUNT_REPOSITORY = Symbol('ACCOUNT_REPOSITORY');

export interface AccountRepository {
  /**
   * Whether an account has this id. Any text gets an answer, also one that no account could have,
   * such as the uid of a user made by hand in the console: that is `false`, never an error.
   */
  exists(id: string): Promise<boolean>;
}
