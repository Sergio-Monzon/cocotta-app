/**
 * The photos whose files have to go from the storage (ADR-0016). The database writes here by itself
 * the ones that a recipe leaves behind, in the same transaction.
 */
export interface DiscardedPhotos {
  /**
   * Notes a photo before its files are stored, for an hour later. If nobody gives it to a recipe by
   * then, its files are deleted.
   */
  expect(photoKey: string): Promise<void>;
  /** Nobody will use it: its files can go now, without waiting for the hour. */
  discard(photoKey: string): Promise<void>;
  /** The ones to delete now, the oldest first. */
  due(limit: number): Promise<string[]>;
  /** Their files are gone. */
  forget(photoKey: string): Promise<void>;
}

export const DISCARDED_PHOTOS = Symbol('DISCARDED_PHOTOS');
