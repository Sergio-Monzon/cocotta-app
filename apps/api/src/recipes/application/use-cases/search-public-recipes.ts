import { recipeSearchWords, type Allergen, type Difficulty } from '@cocotta/domain';

import type { PublicRecipes } from '../ports/public-recipes.js';
import type { PublicRecipeSummaryView, RecipeViews } from './recipe-view.js';

interface Search {
  readonly text?: string | undefined;
  readonly maxMinutes?: number | undefined;
  readonly difficulties?: readonly Difficulty[] | undefined;
  readonly excludedAllergens?: readonly Allergen[] | undefined;
  readonly after?: string | undefined;
}

const orNothing = <Item>(items: readonly Item[] = []) => (items.length > 0 ? items : undefined);

/** The published recipes that have a text and pass every filter, and how many there are (MKT-2). */
export class SearchPublicRecipes {
  constructor(
    private readonly recipes: PublicRecipes,
    private readonly views: RecipeViews,
  ) {}

  async execute({
    text = '',
    maxMinutes,
    difficulties,
    excludedAllergens,
    after,
  }: Search): Promise<{ recipes: PublicRecipeSummaryView[]; next: string | null; total: number }> {
    const words = orNothing(recipeSearchWords(text));
    // Something like «¿?»: nobody wrote it to see every recipe.
    if (words === undefined && text.trim() !== '') return { recipes: [], next: null, total: 0 };
    const filter = {
      words,
      maxMinutes,
      difficulties: orNothing(difficulties),
      without: orNothing(excludedAllergens),
    };
    const { recipes, next } = await this.recipes.list({ ...filter, after });
    return {
      recipes: await Promise.all(recipes.map((recipe) => this.views.publicSummary(recipe))),
      next,
      total: await this.recipes.count(filter),
    };
  }
}
