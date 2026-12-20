import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { RecipeRepository } from '../ports/recipe-repository.js';
import type { RecipeView, RecipeViews } from './recipe-view.js';

/** A recipe of the account. One of someone else does not exist (UXP-1). */
export class GetMyRecipe {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly views: RecipeViews,
  ) {}

  async execute(account: SignedInAccount, id: string): Promise<RecipeView> {
    const recipe = await this.recipes.find(account.id, id);
    if (recipe === undefined) throw new CodedError(CODES.RECIPE_NOT_FOUND);
    return this.views.recipe(recipe);
  }
}
