// The addresses of the recipes of whoever is signed in (G2 § 16, ADR-0012). They carry the id of a
// recipe and nothing about it or its author.

/** «Mis recetas» (rc1), which the tab «Recetario» opens. */
export const RECIPES_PATH = '/recipes';

/** «Nueva receta» (rc7 to rc9). */
export const NEW_RECIPE_PATH = '/recipes/new';

/** The page of a recipe (rc4), as a pattern for the router. */
export const RECIPE_PATH = '/recipes/:id';

/** The form that changes a recipe (rc7 to rc9), as a pattern for the router. */
export const EDIT_RECIPE_PATH = '/recipes/:id/edit';

/** The review of a recipe, a new one too, before it is public (D-PUBLISHFLOW). */
export const REVIEW_RECIPE_PATH = '/recipes/:id/review';

/**
 * The two screens of a new recipe, its form and its review, and the two of a saved one. Each pair is one
 * route, so that going from one to the other, also with «Atrás», loses nothing of what is written.
 */
export const NEW_RECIPE_PATHS = /^\/recipes\/new(?:\/(?<step>review))?\/?$/iu;
export const EDIT_RECIPE_PATHS = /^\/recipes\/(?<id>[^/]+)\/(?<step>edit|review)\/?$/iu;

/** The screen of one of those routes. */
export type RecipeStep = 'form' | 'review';

export function stepOf(step: string | undefined): RecipeStep {
  return step?.toLowerCase() === 'review' ? 'review' : 'form';
}

const FROM_RECIPES = 'recipe-form-from-recipes';
const FROM_RECIPE = 'recipe-form-from-recipe';
const FROM_FORM = 'recipe-review-from-form';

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

const FROM_CARD = 'recipe-from-card';

/**
 * The state of the entry of a public recipe, or of a public profile, that a card or a link of the app
 * opens: «Volver» of the header goes one back, to where the person was.
 */
export const FROM_CARD_STATE = Object.freeze({ cocotta: FROM_CARD });

/** The same, of a recipe that a search opens: the tab bar goes on with «Buscar». */
export const FROM_SEARCH_STATE = Object.freeze({ ...FROM_CARD_STATE, search: true });

/** The same, of a recipe that «Mis recetas» or one's own collection opens: the tab bar goes on with «Recetario». */
export const FROM_COOKBOOK_STATE = Object.freeze({ ...FROM_CARD_STATE, cookbook: true });

/** Whether the screen before this one in the history is one of the app that opened it. */
export function openedFromCard(state: unknown): boolean {
  return (
    typeof state === 'object' && state !== null && 'cocotta' in state && state.cocotta === FROM_CARD
  );
}

/** Whether that screen is «Buscar». */
export function openedFromSearch(state: unknown): boolean {
  return openedFromCard(state) && 'search' in (state as object);
}

/** Whether that screen is «Mis recetas» or a collection of whoever is signed in. */
export function openedFromCookbook(state: unknown): boolean {
  return openedFromCard(state) && 'cookbook' in (state as object);
}

/** The screens that open the form or the review of a recipe. */
type Origin = 'recipes' | 'recipe';

/** The screen that opened the form, which is the one before it in the history, if any. */
export function formOrigin(state: unknown): Origin | undefined {
  if (typeof state !== 'object' || state === null || !('cocotta' in state)) return undefined;
  if (state.cocotta === FROM_RECIPES) return 'recipes';
  return state.cocotta === FROM_RECIPE ? 'recipe' : undefined;
}

/**
 * The state of the entry of the review that the form opens: the form is one back, with `origin` before
 * it, and what it has not saved is the copy with that key, for when the page is loaded again.
 */
export function reviewState(unsavedKey: string, origin: Origin | undefined) {
  return { cocotta: FROM_FORM, unsavedKey, origin };
}

/** Whether the form opened the review, and which screen opened the form. */
export function reviewOrigin(state: unknown): { readonly form: boolean; readonly origin?: Origin } {
  if (typeof state !== 'object' || state === null || !('cocotta' in state)) return { form: false };
  const form = state.cocotta === FROM_FORM;
  const origin = form && 'origin' in state ? state.origin : formOrigin(state);
  return origin === 'recipes' || origin === 'recipe' ? { form, origin } : { form };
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

/**
 * The home page, Explorar, as a pattern for the router, with the address of each of its two tabs
 * (D-EXPLORETABS): one route, so that going from one to the other keeps what each one has.
 */
export const EXPLORE_PATH = /^\/(?:explore\/(?<view>collections)\/?)?$/iu;

/** The address of its tab «Colecciones». */
export const EXPLORE_COLLECTIONS_PATH = '/explore/collections';

/** The whole of «Novedades» until D-EXPLORETABS. The home page has it now. */
export const EXPLORE_LATEST_PATH = '/explore/latest';

/** «Recetas rápidas», which are ready in these minutes or fewer (S4). */
export const EXPLORE_QUICK_PATH = '/explore/quick';
export const QUICK_MINUTES = 30;

/** Searching the public recipes (b1 of M4). What someone searches is never in the address (ADR-0018 § 8). */
export const SEARCH_PATH = '/search';

/**
 * The public profile of an alias (u1 of M4), as a pattern for the router, with the address of each of its
 * two tabs (D-PROFILETABS): one route, so that going from one to the other keeps the recipes that it has.
 * Some apps encode the «@» of a link that they send, and the router leaves it encoded.
 */
export const PROFILE_PATH = /^\/(?:@|%40)(?<alias>[^/]+)(?:\/(?<view>collections))?\/?$/u;

/** The address of the public profile of an alias (ADR-0018 § 7), which carries its «@». */
export function profileHref(alias: string): string {
  return `/@${encodeURIComponent(alias)}`;
}

/** The address of the tab «Colecciones» of that profile. */
export function profileCollectionsHref(alias: string): string {
  return `${profileHref(alias)}/collections`;
}

/** The two tabs of the home page are one screen, and those of a profile. Any other address is its own. */
export function screenOf(path: string): string {
  if (EXPLORE_PATH.test(path)) return '/';
  const alias = PROFILE_PATH.exec(path)?.groups?.alias;
  return alias === undefined ? path : `/@${alias}`;
}

/** The address of the review of a recipe, or of a new one without `id`. */
export function reviewHref(id: string | undefined): string {
  return `${id === undefined ? NEW_RECIPE_PATH : recipeHref(id)}/review`;
}

/** The address of the form that changes a recipe (rc7 to rc9). */
export function editRecipeHref(id: string): string {
  return `${recipeHref(id)}/edit`;
}
