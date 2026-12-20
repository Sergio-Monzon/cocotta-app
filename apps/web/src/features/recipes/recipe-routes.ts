// The addresses of the recipes of whoever is signed in (G2 § 16, ADR-0012). They carry the id of a
// recipe and nothing about it or its author.

/** «Mis recetas» (rc1), which the home page opens until M4 brings the tab bar. */
export const RECIPES_PATH = '/recipes';

/** «Nueva receta» (rc7 to rc9). */
export const NEW_RECIPE_PATH = '/recipes/new';

/** The page of a recipe (rc4), as a pattern for the router. */
export const RECIPE_PATH = '/recipes/:id';

/** The form that changes a recipe (rc7 to rc9), as a pattern for the router. */
export const EDIT_RECIPE_PATH = '/recipes/:id/edit';

const FROM_RECIPES = 'recipe-form-from-recipes';
const FROM_RECIPE = 'recipe-form-from-recipe';

/** The state of the entry of the form that «Nueva receta» opens: «Mis recetas» is one back. */
export const FROM_RECIPES_STATE = Object.freeze({ cocotta: FROM_RECIPES });

/** The state of the entry of the form that «Editar» opens: the page of the recipe is one back. */
export const FROM_RECIPE_STATE = Object.freeze({ cocotta: FROM_RECIPE });

/** Whether the screen that the form leaves to is the one before it in the history. */
export function openedFromRecipes(state: unknown): boolean {
  if (typeof state !== 'object' || state === null || !('cocotta' in state)) return false;
  return state.cocotta === FROM_RECIPES || state.cocotta === FROM_RECIPE;
}

/** The address of a recipe. */
export function recipeHref(id: string): string {
  return `${RECIPES_PATH}/${encodeURIComponent(id)}`;
}

/** The address of the form that changes a recipe (rc7 to rc9). */
export function editRecipeHref(id: string): string {
  return `${recipeHref(id)}/edit`;
}
