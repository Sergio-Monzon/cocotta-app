import { needsAllergenReview, publicationGaps } from '@cocotta/domain';

import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { RecipeRepository, RecipeToStore, StoredRecipe } from '../ports/recipe-repository.js';
import { recipeToStore, type RecipeInput } from './recipe-input.js';
import type { RecipeView, RecipeViews } from './recipe-view.js';

/** The recipe, and whether its author marked the box of a public one. */
export interface ReplaceInput extends RecipeInput {
  readonly allergensReviewed?: boolean | undefined;
}

/** Saves a recipe of the account again, whole: the last version saved is the one that stays. */
export class ReplaceRecipe {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly views: RecipeViews,
  ) {}

  async execute(
    account: SignedInAccount,
    id: string,
    { allergensReviewed = false, ...input }: ReplaceInput,
  ): Promise<RecipeView> {
    const next = recipeToStore(input);
    const recipe = await this.recipes.replace(account.id, id, next, (saved) => {
      if (saved.published) checkStaysPublic(saved, next, allergensReviewed);
    });
    if (recipe === undefined) throw new CodedError(CODES.RECIPE_NOT_FOUND);
    return this.views.recipe(recipe);
  }
}

/** A public recipe never stays halfway, nor with allergens that nobody reviewed (ADR-0018 § 2). */
function checkStaysPublic(saved: StoredRecipe, next: RecipeToStore, reviewed: boolean): void {
  if (publicationGaps(next).length > 0) throw new CodedError(CODES.RECIPE_NOT_PUBLISHABLE);
  if (!reviewed && needsAllergenReview(saved.ingredients, next.ingredients)) {
    throw new CodedError(CODES.ALLERGENS_NOT_REVIEWED);
  }
}
