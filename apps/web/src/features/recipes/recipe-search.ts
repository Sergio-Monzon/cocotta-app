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

/**
 * The account whose search an entry of the history has. Its entries stay in the tab when it signs out,
 * and nobody else may see them. The screen writes it as soon as an account is there; a search made
 * without a session is of nobody yet.
 */
export function searchedBy(state: unknown): string | undefined {
  if (typeof state !== 'object' || state === null || !('searchedBy' in state)) return undefined;
  return String(state.searchedBy);
}

const { text, maxMinutes, difficulties, excludedAllergens } = recipeSearchRequestSchema.shape;

/** What `schema` can read of `value`, or nothing. */
function read<T>(schema: { safeParse(value: unknown): { data?: T } }, value: unknown) {
  return schema.safeParse(value).data;
}

/** The items of a list that `schema` can read, or nothing if there are none. */
function readEach<T>(
  schema: { safeParse(value: unknown): { data?: T[] | undefined } },
  value: unknown,
) {
  const items = Array.isArray(value) ? value.flatMap((item) => read(schema, [item]) ?? []) : [];
  return items.length > 0 ? items : undefined;
}

/**
 * The search of an entry of the history: every recipe, if it has none that can be read. Each part is
 * read by itself: one that cannot be must not take with it the allergens that the person leaves out.
 */
export function searchFrom(state: unknown): RecipeSearch {
  if (typeof state !== 'object' || state === null || !('recipeSearch' in state)) return {};
  const search = Object(state.recipeSearch) as Record<keyof RecipeSearch, unknown>;
  const parts = {
    text: read(text, search.text),
    maxMinutes: read(maxMinutes, search.maxMinutes),
    difficulties: readEach(difficulties, search.difficulties),
    excludedAllergens: readEach(excludedAllergens, search.excludedAllergens),
  };
  return {
    ...(parts.text !== undefined && { text: parts.text }),
    ...(parts.maxMinutes !== undefined && { maxMinutes: parts.maxMinutes }),
    ...(parts.difficulties && { difficulties: parts.difficulties }),
    ...(parts.excludedAllergens && { excludedAllergens: parts.excludedAllergens }),
  };
}
