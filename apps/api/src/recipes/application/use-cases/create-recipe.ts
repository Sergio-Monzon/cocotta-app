import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import type { RecipeRepository } from '../ports/recipe-repository.js';
import { recipeToStore, type RecipeInput } from './recipe-input.js';
import type { RecipeView, RecipeViews } from './recipe-view.js';

/** Saves a new private recipe of the account, also halfway (UXP-1). */
export class CreateRecipe {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly views: RecipeViews,
  ) {}

  async execute(account: SignedInAccount, input: RecipeInput): Promise<RecipeView> {
    return this.views.recipe(await this.recipes.create(account.id, recipeToStore(input)));
  }
}
