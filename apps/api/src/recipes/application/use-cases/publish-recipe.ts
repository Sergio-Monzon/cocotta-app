import { publicationGaps, type Allergen } from '@cocotta/domain';

import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { RecipeRepository, StoredRecipe } from '../ports/recipe-repository.js';
import type { RecipeView, RecipeViews } from './recipe-view.js';

/** What the author had in front when they said that they reviewed it. */
export interface Review {
  readonly allergensReviewed: boolean;
  /** Every ingredient, in order. */
  readonly ingredients: readonly {
    readonly name: string;
    readonly note: string;
    readonly addedAllergens: readonly Allergen[];
  }[];
}

/**
 * Makes a recipe of the account public (UXP-2, ADR-0018 § 2), also one that already is. The allergens
 * given to its unknown ingredients are saved in the same change, so it is never public without them.
 */
export class PublishRecipe {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly views: RecipeViews,
  ) {}

  async execute(account: SignedInAccount, id: string, review: Review): Promise<RecipeView> {
    const recipe = await this.recipes.publish(account.id, id, (saved) => {
      checkReview(saved, review);
      return review.ingredients.map(({ addedAllergens }) => addedAllergens);
    });
    if (recipe === undefined) throw new CodedError(CODES.RECIPE_NOT_FOUND);
    return this.views.recipe(recipe);
  }
}

function checkReview(saved: StoredRecipe, { allergensReviewed, ingredients }: Review): void {
  // First what the recipe lacks: there is nothing to review yet (p4).
  if (publicationGaps(saved).length > 0) throw new CodedError(CODES.RECIPE_NOT_PUBLISHABLE);
  if (!allergensReviewed) throw new CodedError(CODES.ALLERGENS_NOT_REVIEWED);
  // Another tab may have saved other ingredients meanwhile, which nobody has reviewed.
  const same =
    saved.ingredients.length === ingredients.length &&
    saved.ingredients.every(
      ({ name, note }, index) =>
        name === ingredients[index]?.name && note === ingredients[index].note,
    );
  if (!same) throw new CodedError(CODES.RECIPE_CHANGED);
}
