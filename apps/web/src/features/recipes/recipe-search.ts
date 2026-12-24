import { recipeSearchRequestSchema, type RecipeSearchRequest } from '@cocotta/contracts';

/**
 * What a person searches. It goes in the entry of the screen in the history, so that it is there when
 * they come back from a recipe or load the page again. Never in the address, which can end in a log or
 * in a message: the allergens that someone leaves out can say something about their health (ADR-0018 § 8).
 */
export type RecipeSearch = Omit<RecipeSearchRequest, 'after'>;

/** The filters of a search, which the person chooses in their sheet. */
export type RecipeFilters = Omit<RecipeSearch, 'text'>;

/** The times that the person can choose, in minutes (b3 of M4). */
export const SEARCH_TIMES = [15, 30, 60] as const;

/** The state of the entry of the screen that shows `search`. */
export function searchState(search: RecipeSearch) {
  return { recipeSearch: search };
}

const searchSchema = recipeSearchRequestSchema.omit({ after: true });

/** The search of an entry of the history: every recipe, if it has none that can be read. */
export function searchFrom(state: unknown): RecipeSearch {
  if (typeof state !== 'object' || state === null || !('recipeSearch' in state)) return {};
  const search = searchSchema.safeParse(state.recipeSearch);
  return search.success ? search.data : {};
}
