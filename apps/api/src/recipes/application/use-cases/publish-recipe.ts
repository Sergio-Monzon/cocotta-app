import { ALLERGENS, giveToUnknown, publicationGaps, type Allergen } from '@cocotta/domain';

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
    /** The added allergens that it had when they opened the screen. */
    readonly savedAllergens: readonly Allergen[];
    /** The ones that it has from now on. */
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
      return review.ingredients.map(({ addedAllergens }) => tidy(addedAllergens));
    });
    if (recipe === undefined) throw new CodedError(CODES.RECIPE_NOT_FOUND);
    return this.views.recipe(recipe);
  }
}

/** Each one once, in the order of the list. */
const tidy = (allergens: readonly Allergen[]) =>
  ALLERGENS.filter((allergen) => allergens.includes(allergen));

function checkReview(saved: StoredRecipe, { allergensReviewed, ingredients }: Review): void {
  // First what the recipe lacks: there is nothing to review yet (p4).
  if (publicationGaps(saved).length > 0) throw new CodedError(CODES.RECIPE_NOT_PUBLISHABLE);
  if (!allergensReviewed) throw new CodedError(CODES.ALLERGENS_NOT_REVIEWED);
  // Another tab may have saved other ingredients or allergens meanwhile. Nobody has reviewed them, and
  // publishing the older ones would write over them.
  const lines = giveToUnknown(saved.ingredients, saved.addedAllergens);
  const same =
    lines.length === ingredients.length &&
    ingredients.every(({ name, note, savedAllergens }, index) => {
      const line = lines[index];
      return (
        name === line?.name &&
        note === line.note &&
        tidy(savedAllergens).join() === line.addedAllergens.join()
      );
    });
  if (!same) throw new CodedError(CODES.RECIPE_CHANGED);
}
