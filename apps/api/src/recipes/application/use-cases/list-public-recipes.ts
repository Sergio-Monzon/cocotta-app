import { parseAliasFormat } from '@cocotta/domain';

import type { PublicRecipeFilter, PublicRecipes } from '../ports/public-recipes.js';
import type { PublicRecipeSummaryView, RecipeViews } from './recipe-view.js';

/** The published recipes, the last one first and page by page (MKT-1, D-HOMEBLOCKS). */
export class ListPublicRecipes {
  constructor(
    private readonly recipes: PublicRecipes,
    private readonly views: RecipeViews,
  ) {}

  async execute({
    alias: written,
    ...filter
  }: PublicRecipeFilter): Promise<{ recipes: PublicRecipeSummaryView[]; next: string | null }> {
    let alias: string | undefined;
    if (written !== undefined) {
      const parsed = parseAliasFormat(written);
      // Nobody can have it, so nobody has published anything with it.
      if (!parsed.ok) return { recipes: [], next: null };
      alias = parsed.alias;
    }
    const { recipes, next } = await this.recipes.list({ ...filter, alias });
    return {
      recipes: await Promise.all(recipes.map((recipe) => this.views.publicSummary(recipe))),
      next,
    };
  }
}
