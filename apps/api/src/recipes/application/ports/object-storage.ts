/** The files, outside the database: R2 in the demo, and Silo on this machine and in CI (ADR-0016). */
export interface ObjectStorage {
  /** Throws `PHOTO_STORAGE_UNAVAILABLE` if the file could not be stored. */
  put(name: string, content: Buffer): Promise<void>;
  /** Deletes a file, or does nothing if it is not there. It throws as `put`. */
  delete(name: string): Promise<void>;
  /** An address that shows the file for an hour at most, and to whoever has it (D-PHOTOS). */
  signedUrl(name: string): Promise<string>;
}

export const OBJECT_STORAGE = Symbol('OBJECT_STORAGE');
