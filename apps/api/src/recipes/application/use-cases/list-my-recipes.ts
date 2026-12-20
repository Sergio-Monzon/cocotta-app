import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import type { RecipeRepository, RecipeSummary } from '../ports/recipe-repository.js';

/** «Mis recetas»: every recipe of the account, the last one saved first (rc1 of G2 § 16). */
export class ListMyRecipes {
  constructor(private readonly recipes: RecipeRepository) {}

  execute(account: SignedInAccount): Promise<RecipeSummary[]> {
    return this.recipes.list(account.id);
  }
}
