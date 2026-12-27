import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import { RetryLaterError } from '../../../shared/errors/retry-later-error.js';
import type { DiscardedPhotos } from '../ports/discarded-photos.js';
import type { ImageProcessor, PhotoCopies } from '../ports/image-processor.js';
import type { ObjectStorage } from '../ports/object-storage.js';
import type { PhotoUploads } from '../ports/photo-uploads.js';
import { secondsUntilFree } from './daily-quota.js';
import type { EmptyPhotoBin } from './empty-photo-bin.js';
import { photoFiles } from './photo-files.js';

/** D-PHOTOS. */
const MAX_BYTES = 10 * 1024 * 1024;

/** The photos being received at the same time, each one up to 10 MB of memory (ADR-0016). */
const MAX_AT_ONCE = 8;

/** Of those, the ones of the same account: nobody can take the places of everyone else. */
const MAX_AT_ONCE_FOR_ONE = 2;

/**
 * Photos that an account stores in 24 hours (D-RATELIMIT, ADR-0017): one for each of the 50 recipes of
 * a day, and a change of each. What R2 keeps never grows past the recipes and the accounts, since each
 * keeps one photo and the one it replaces is deleted; this stops the work of changing it without end. R2
 * has no spending cap, and the account of the README is public. Taking one out does not give its place
 * back: each one was paid, also one that was opened and then could not be stored.
 */
export const PHOTOS_PER_DAY = 100;

/**
 * The way of every photo, from the request to the storage (D-PHOTOS, ADR-0016): that of a recipe and that
 * of a person share its limits. The original is never stored.
 */
export class ReceivePhoto {
  /**
   * The account of each upload being received. The module builds a single `ReceivePhoto`, so it has
   * every one of the instance.
   */
  private readonly running: string[] = [];

  constructor(
    private readonly discarded: DiscardedPhotos,
    private readonly images: ImageProcessor,
    private readonly storage: ObjectStorage,
    private readonly bin: EmptyPhotoBin,
    private readonly newPhotoKey: () => string,
    private readonly uploads: PhotoUploads,
  ) {}

  /**
   * Stores the `copies` of the photo and gives its name to `keep`, which writes it where it belongs. If
   * `keep` answers `undefined`, that is gone, and so are the files.
   */
  async execute<T>(
    accountId: string,
    upload: AsyncIterable<Uint8Array>,
    copies: readonly (keyof PhotoCopies)[],
    keep: (photoKey: string) => Promise<T | undefined>,
  ): Promise<T | undefined> {
    const wait = secondsUntilFree(await this.uploads.inLastDay(accountId), PHOTOS_PER_DAY);
    if (wait !== undefined) throw new RetryLaterError(CODES.PHOTOS_DAILY_FULL, wait);
    const own = this.running.filter((running) => running === accountId).length;
    if (this.running.length >= MAX_AT_ONCE || own >= MAX_AT_ONCE_FOR_ONE) {
      throw new CodedError(CODES.PHOTO_BUSY);
    }
    this.running.push(accountId);
    try {
      const images = await this.images.copiesOf(await readWhole(upload));
      // Counted once the costly work is done and before anything is stored: if noting it fails, nothing
      // was kept, and the error tells the truth. A photo that cannot be opened does not count.
      await this.uploads.record(accountId);
      const photoKey = this.newPhotoKey();
      const files = photoFiles(photoKey);
      // Noted first: whatever fails from here on, the files do not stay behind.
      await this.discarded.expect(photoKey);
      await Promise.all(copies.map((copy) => this.storage.put(files[copy], images[copy])));
      const kept = await keep(photoKey);
      // Someone deleted it meanwhile, in another tab, perhaps with the whole account. Whatever emptied
      // the bin then did not know about these files, so they go now.
      if (kept === undefined) await this.discarded.discard(photoKey);
      await this.bin.execute();
      return kept;
    } finally {
      this.running.splice(this.running.indexOf(accountId), 1);
    }
  }
}

/** Reads the upload, and stops as soon as it is too big, whatever size the request announced. */
async function readWhole(upload: AsyncIterable<Uint8Array>): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  for await (const chunk of upload) {
    bytes += chunk.length;
    if (bytes > MAX_BYTES) throw new CodedError(CODES.PHOTO_TOO_LARGE);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
