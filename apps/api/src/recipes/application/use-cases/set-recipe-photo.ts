import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { DiscardedPhotos } from '../ports/discarded-photos.js';
import type { ImageProcessor } from '../ports/image-processor.js';
import type { ObjectStorage } from '../ports/object-storage.js';
import type { RecipeRepository } from '../ports/recipe-repository.js';
import type { EmptyPhotoBin } from './empty-photo-bin.js';
import { photoFiles } from './photo-files.js';
import type { RecipeView, RecipeViews } from './recipe-view.js';

/** D-PHOTOS. */
const MAX_BYTES = 10 * 1024 * 1024;

/** The photos being received at the same time, each one up to 10 MB of memory (ADR-0016). */
const MAX_AT_ONCE = 8;

/**
 * Gives a recipe its photo, in place of the one it had (D-PHOTOS, ADR-0016). Nothing is read until
 * the recipe turns out to be of the account, and the original is never stored.
 */
export class SetRecipePhoto {
  /** The module builds a single one, so it counts every upload of the instance. */
  private running = 0;

  constructor(
    private readonly recipes: RecipeRepository,
    private readonly discarded: DiscardedPhotos,
    private readonly images: ImageProcessor,
    private readonly storage: ObjectStorage,
    private readonly bin: EmptyPhotoBin,
    private readonly views: RecipeViews,
    private readonly newPhotoKey: () => string,
  ) {}

  async execute(
    account: SignedInAccount,
    id: string,
    upload: AsyncIterable<Uint8Array>,
  ): Promise<RecipeView> {
    if ((await this.recipes.find(account.id, id)) === undefined) {
      throw new CodedError(CODES.RECIPE_NOT_FOUND);
    }
    if (this.running >= MAX_AT_ONCE) throw new CodedError(CODES.PHOTO_BUSY);
    this.running += 1;
    try {
      const view = await this.store(account, id, await readWhole(upload));
      await this.bin.execute();
      return view;
    } finally {
      this.running -= 1;
    }
  }

  private async store(account: SignedInAccount, id: string, image: Buffer): Promise<RecipeView> {
    const copies = await this.images.copiesOf(image);
    const photoKey = this.newPhotoKey();
    const { large, small } = photoFiles(photoKey);
    // Noted first: whatever fails from here on, the files do not stay behind.
    await this.discarded.expect(photoKey);
    await Promise.all([
      this.storage.put(large, copies.large),
      this.storage.put(small, copies.small),
    ]);
    const recipe = await this.recipes.setPhoto(account.id, id, photoKey);
    // Someone deleted it meanwhile, in another tab.
    if (recipe === undefined) throw new CodedError(CODES.RECIPE_NOT_FOUND);
    return this.views.recipe(recipe);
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
