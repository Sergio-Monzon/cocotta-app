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

/**
 * The state of the entry of the form that «Seguir» of «Mis recetas» opens: which of the recipes that
 * the person did not save it goes on with, by its key, which says nothing about it.
 */
export function resumeState(unsavedKey: string): Readonly<{ cocotta: string; unsavedKey: string }> {
  return { cocotta: FROM_RECIPES, unsavedKey };
}

/** The screen that opened the form, which is the one before it in the history, if any. */
export function formOrigin(state: unknown): 'recipes' | 'recipe' | undefined {
  if (typeof state !== 'object' || state === null || !('cocotta' in state)) return undefined;
  if (state.cocotta === FROM_RECIPES) return 'recipes';
  return state.cocotta === FROM_RECIPE ? 'recipe' : undefined;
}

/** The key of the unsaved recipe that the form goes on with, if any. */
export function unsavedKeyFrom(state: unknown): string | undefined {
  if (typeof state !== 'object' || state === null || !('unsavedKey' in state)) return undefined;
  return typeof state.unsavedKey === 'string' ? state.unsavedKey : undefined;
}

/** The address of a recipe. */
export function recipeHref(id: string): string {
  return `${RECIPES_PATH}/${encodeURIComponent(id)}`;
}

/** The address of the form that changes a recipe (rc7 to rc9). */
export function editRecipeHref(id: string): string {
  return `${recipeHref(id)}/edit`;
}
