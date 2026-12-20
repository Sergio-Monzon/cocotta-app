import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import type { RecipeRepository } from '../ports/recipe-repository.js';
import type { RecipeSummaryView, RecipeViews } from './recipe-view.js';

/** «Mis recetas»: every recipe of the account, the last one saved first (rc1 of G2 § 16). */
export class ListMyRecipes {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly views: RecipeViews,
  ) {}

  async execute(account: SignedInAccount): Promise<RecipeSummaryView[]> {
    const recipes = await this.recipes.list(account.id);
    return Promise.all(recipes.map((recipe) => this.views.summary(recipe)));
  }
}
