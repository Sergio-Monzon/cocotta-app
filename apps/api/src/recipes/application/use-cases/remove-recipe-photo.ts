import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { RecipeRepository } from '../ports/recipe-repository.js';
import type { EmptyPhotoBin } from './empty-photo-bin.js';

/** Takes the photo out of a recipe. Doing it twice is the same as doing it once. */
export class RemoveRecipePhoto {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly bin: EmptyPhotoBin,
  ) {}

  async execute(account: SignedInAccount, id: string): Promise<void> {
    if ((await this.recipes.setPhoto(account.id, id, null)) === undefined) {
      throw new CodedError(CODES.RECIPE_NOT_FOUND);
    }
    await this.bin.execute();
  }
}
