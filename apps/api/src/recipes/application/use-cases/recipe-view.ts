import { declareAllergens, type Allergen } from '@cocotta/domain';

import type { StoredRecipe } from '../ports/recipe-repository.js';

/** A recipe with what it declares, worked out each time from the list of today (ADR-0015). */
export interface RecipeView extends StoredRecipe {
  readonly allergens: { status: 'declared'; allergens: Allergen[] } | { status: 'not_declared' };
}

export function recipeView(recipe: StoredRecipe): RecipeView {
  const declaration = declareAllergens({
    fromIngredients: recipe.ingredients.map(({ contains }) => contains),
    added: recipe.addedAllergens,
  });
  return {
    ...recipe,
    allergens:
      declaration.status === 'declared'
        ? { status: 'declared', allergens: [...declaration.allergens] }
        : { status: 'not_declared' },
  };
}
