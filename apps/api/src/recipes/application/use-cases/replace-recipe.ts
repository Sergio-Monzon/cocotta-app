import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { RecipeRepository } from '../ports/recipe-repository.js';
import { recipeToStore, type RecipeInput } from './recipe-input.js';
import type { RecipeView, RecipeViews } from './recipe-view.js';

/** Saves a recipe of the account again, whole: the last version saved is the one that stays. */
export class ReplaceRecipe {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly views: RecipeViews,
  ) {}

  async execute(account: SignedInAccount, id: string, input: RecipeInput): Promise<RecipeView> {
    const recipe = await this.recipes.replace(account.id, id, recipeToStore(input));
    if (recipe === undefined) throw new CodedError(CODES.RECIPE_NOT_FOUND);
    return this.views.recipe(recipe);
  }
}
