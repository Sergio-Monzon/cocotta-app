import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import type { RecipeRepository } from '../ports/recipe-repository.js';
import { recipeToStore, type RecipeInput } from './recipe-input.js';
import { recipeView, type RecipeView } from './recipe-view.js';

/** Saves a new private recipe of the account, also halfway (UXP-1). */
export class CreateRecipe {
  constructor(private readonly recipes: RecipeRepository) {}

  async execute(account: SignedInAccount, input: RecipeInput): Promise<RecipeView> {
    return recipeView(await this.recipes.create(account.id, recipeToStore(input)));
  }
}
