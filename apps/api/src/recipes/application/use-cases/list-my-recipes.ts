import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import type { RecipeRepository } from '../ports/recipe-repository.js';
import type { RecipeSummaryView, RecipeViews } from './recipe-view.js';

/** «Mis recetas»: the recipes of the account, the last one saved first and page by page (rc1 of G2 § 16). */
export class ListMyRecipes {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly views: RecipeViews,
  ) {}

  async execute(
    account: SignedInAccount,
    after?: string,
  ): Promise<{ recipes: RecipeSummaryView[]; next: string | null; total: number }> {
    const { recipes, next, total } = await this.recipes.list(account.id, after);
    return {
      recipes: await Promise.all(recipes.map((recipe) => this.views.summary(recipe))),
      next,
      total,
    };
  }
}
