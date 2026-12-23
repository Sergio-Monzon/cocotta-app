import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { PublicRecipes } from '../ports/public-recipes.js';
import type { PublicRecipeView, RecipeViews } from './recipe-view.js';

/** A recipe that its author published, for anyone (ADR-0018). A private one does not exist here. */
export class GetPublicRecipe {
  constructor(
    private readonly recipes: PublicRecipes,
    private readonly views: RecipeViews,
  ) {}

  async execute(id: string): Promise<PublicRecipeView> {
    const recipe = await this.recipes.find(id);
    if (recipe === undefined) throw new CodedError(CODES.RECIPE_NOT_FOUND);
    return this.views.recipe(recipe);
  }
}
