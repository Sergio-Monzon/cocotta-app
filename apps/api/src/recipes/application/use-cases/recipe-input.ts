import { ingredientKey, parseRecipe, type RecipeFields } from '@cocotta/domain';

import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { RecipeToStore } from '../ports/recipe-repository.js';

/** What a person sends to save a recipe. */
export type RecipeInput = RecipeFields;

/**
 * The recipe to store, tidied and checked by the domain (D-RECIPELIMITS). The web checks the same
 * rules before it sends anything and shows each one in its field, so here one code is enough.
 *
 * Each name carries its key, and the list decides what it means: the request cannot say that an
 * ingredient is another one, nor that it has no allergens (D-ALLERGENLOCK). It can only add some.
 */
export function recipeToStore(fields: RecipeInput): RecipeToStore {
  const result = parseRecipe(fields);
  if (!result.ok) throw new CodedError(CODES.RECIPE_INVALID);
  return {
    ...result.recipe,
    ingredients: result.recipe.ingredients.map((line) => ({
      ...line,
      addedAllergens: [...line.addedAllergens],
      key: ingredientKey(line.name),
    })),
  };
}
