// The photos of an account, as deleting the account sees them (ADR-0011, «Borrar la cuenta», D-DELETE:
// the photos of its private recipes are deleted with the account). Nothing here names a storage or SQL.

/** Identifies the port before NestJS, which cannot see an interface at run time (ADR-0004). */
export const ACCOUNT_PHOTOS = Symbol('ACCOUNT_PHOTOS');

export interface AccountPhotos {
  /**
   * Deletes the files of the photos that the account left behind. The database has already noted
   * them, in the transaction that deleted the account (ADR-0016), so it is called after the commit:
   * a storage cannot roll back. It never fails, because the account is already gone. What could not
   * be deleted stays noted.
   */
  deleteLeftFiles(): Promise<void>;
}
