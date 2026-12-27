import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { RecipeRepository } from '../ports/recipe-repository.js';
import type { ReceivePhoto } from './receive-photo.js';
import type { RecipeView, RecipeViews } from './recipe-view.js';

/**
 * Gives a recipe its photo, in place of the one it had (D-PHOTOS, ADR-0016). Nothing is read until
 * the recipe turns out to be of the account.
 */
export class SetRecipePhoto {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly receive: ReceivePhoto,
    private readonly views: RecipeViews,
  ) {}

  async execute(
    account: SignedInAccount,
    id: string,
    upload: AsyncIterable<Uint8Array>,
  ): Promise<RecipeView> {
    if ((await this.recipes.find(account.id, id)) === undefined) {
      throw new CodedError(CODES.RECIPE_NOT_FOUND);
    }
    const recipe = await this.receive.execute(account.id, upload, ['large', 'small'], (photoKey) =>
      this.recipes.setPhoto(account.id, id, photoKey),
    );
    if (recipe === undefined) throw new CodedError(CODES.RECIPE_NOT_FOUND);
    return this.views.recipe(recipe);
  }
}
