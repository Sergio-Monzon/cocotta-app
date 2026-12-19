import type { DiscardedPhotos } from '../ports/discarded-photos.js';
import type { ObjectStorage } from '../ports/object-storage.js';
import { photoFiles } from './photo-files.js';

/** The photos that are deleted at the same time. */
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

  /**
   * Ten photos at most, because someone is waiting for another answer, or `whole`, when an account
   * goes with everything that it had. It stops at the first ten with a failure, so a storage that is
   * down is not asked again and again.
   */
  async execute({ whole = false }: { whole?: boolean } = {}): Promise<void> {
    try {
      let due: string[];
      do {
        due = await this.discarded.due(AT_ONCE);
        const results = await Promise.allSettled(due.map((photoKey) => this.delete(photoKey)));
        if (results.some(({ status }) => status === 'rejected')) {
          this.onFailure();
          return;
        }
      } while (whole && due.length === AT_ONCE);
    } catch {
      this.onFailure();
    }
  }

  private async delete(photoKey: string): Promise<void> {
    const { large, small } = photoFiles(photoKey);
    await Promise.all([this.storage.delete(large), this.storage.delete(small)]);
    // Only now: if one of them had failed, the note would still be there.
    await this.discarded.forget(photoKey);
  }
}
