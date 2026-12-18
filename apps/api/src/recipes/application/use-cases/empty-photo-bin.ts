import type { DiscardedPhotos } from '../ports/discarded-photos.js';
import type { ObjectStorage } from '../ports/object-storage.js';
import { photoFiles } from './photo-files.js';

/** A few at a time, because someone is waiting for the answer of another request. */
const AT_ONCE = 10;

/**
 * Deletes from the storage the photos that nobody uses (ADR-0016). It runs after the change that
 * discards one, and never fails: what the person asked for is already done. A photo that could not
 * be deleted stays noted, and the next time tries again.
 */
export class EmptyPhotoBin {
  constructor(
    private readonly discarded: DiscardedPhotos,
    private readonly storage: ObjectStorage,
    /** Leaves a trace of the failure, with no name of any file. */
    private readonly onFailure: () => void,
  ) {}

  async execute(): Promise<void> {
    try {
      for (const photoKey of await this.discarded.due(AT_ONCE)) {
        const { large, small } = photoFiles(photoKey);
        await this.storage.delete(large);
        await this.storage.delete(small);
        // Only now: if one of them had failed, the note would still be there.
        await this.discarded.forget(photoKey);
      }
    } catch {
      this.onFailure();
    }
  }
}
