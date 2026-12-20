// The addresses of the recipes of whoever is signed in (G2 § 16, ADR-0012). They carry the id of a
// recipe and nothing about it or its author.

/** «Mis recetas» (rc1), which the home page opens until M4 brings the tab bar. */
export const RECIPES_PATH = '/recipes';

/** «Nueva receta» (rc7 to rc9). */
export const NEW_RECIPE_PATH = '/recipes/new';

/** The page of a recipe (rc4), as a pattern for the router. */
export const RECIPE_PATH = '/recipes/:id';

/** The address of a recipe. */
export function recipeHref(id: string): string {
  return `${RECIPES_PATH}/${encodeURIComponent(id)}`;
}

/** The address of the form that changes a recipe (rc7 to rc9). */
export function editRecipeHref(id: string): string {
  return `${recipeHref(id)}/edit`;
}
