// The photo of a person (D-AVATAR), and the files that an account leaves behind when it is deleted, also
// those of its private recipes (ADR-0011, «Borrar la cuenta», D-DELETE). Nothing here names a storage or
// SQL.

/** Identifies the port before NestJS, which cannot see an interface at run time (ADR-0004). */
export const ACCOUNT_PHOTOS = Symbol('ACCOUNT_PHOTOS');

export interface AccountPhotos {
  /**
   * Stores the photo that arrives, with the limits of every photo (ADR-0016, ADR-0017), and gives its
   * name to `keep`. If `keep` answers `undefined`, the account is gone, and so is the file.
   */
  receive<T>(
    accountId: string,
    upload: AsyncIterable<Uint8Array>,
    keep: (photoKey: string) => Promise<T | undefined>,
  ): Promise<T | undefined>;
  /** An address that shows the photo for an hour at most, and to whoever has it (D-PHOTOS). */
  linkTo(photoKey: string): Promise<string>;
  /**
   * Deletes the file of a photo that another image replaced, after the commit that noted it. It never
   * fails either.
   */
  deleteReplaced(): Promise<void>;
  /**
   * Deletes the files of the photos that the account left behind. The database has already noted
   * them, in the transaction that deleted the account (ADR-0016), so it is called after the commit:
   * a storage cannot roll back. It never fails, because the account is already gone. What could not
   * be deleted stays noted.
   */
  deleteLeftFiles(): Promise<void>;
}
