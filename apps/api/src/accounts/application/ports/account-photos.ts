// The photos of an account, as deleting the account sees them (ADR-0011, «Borrar la cuenta», D-DELETE:
// the photos are deleted with the account). M2 has no photos yet, so its adapter deletes nothing; M3
// connects it to the photos it stores. Nothing here names a storage or SQL.

/** Identifies the port before NestJS, which cannot see an interface at run time (ADR-0004). */
export const ACCOUNT_PHOTOS = Symbol('ACCOUNT_PHOTOS');

export interface AccountPhotos {
  /**
   * Deletes every photo of the account of `accountId`. Called inside the transaction that deletes
   * the account, after its row is locked and before the row and the user are deleted: a failure
   * rolls the deletion back.
   */
  deleteAllOf(accountId: string): Promise<void>;
}
