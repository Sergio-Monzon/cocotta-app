import type { Difficulty } from '@cocotta/domain';

import type { StoredLine, StoredRecipe } from './recipe-repository.js';

/** A published recipe. Its account is not here: only the alias, or null if it was deleted. */
export interface PublicRecipe extends Omit<StoredRecipe, 'published'> {
  readonly alias: string | null;
}

/** A published recipe as its card shows it, with what its allergens come from. */
export interface PublicRecipeSummary extends Pick<
  StoredRecipe,
  'id' | 'title' | 'totalMinutes' | 'photoKey' | 'addedAllergens'
> {
  readonly alias: string | null;
  readonly difficulty: Difficulty | null;
  readonly ingredients: readonly Pick<StoredLine, 'linked' | 'contains' | 'addedAllergens'>[];
}

/** What narrows the list. Every part that is there counts. */
export interface PublicRecipeFilter {
  readonly maxMinutes?: number | undefined;
  /** In its stored form. */
  readonly alias?: string | undefined;
  /** The `next` of the page before. */
  readonly after?: string | undefined;
}

export interface PublicRecipePage {
  readonly recipes: readonly PublicRecipeSummary[];
  /** Where the next page starts, or null if this is the last one. */
  readonly next: string | null;
}

/**
 * What anyone can read (ADR-0018 § 1). Nothing here takes an account, because nothing here can answer
 * a private recipe: the adapter reads from views that do not hold them.
 */
export interface PublicRecipes {
  /** The last one published first, twenty at most. */
  list(filter: PublicRecipeFilter): Promise<PublicRecipePage>;
  /** `undefined` for a private recipe, as for one that never was. */
  find(id: string): Promise<PublicRecipe | undefined>;
  /** How many this alias, in its stored form, has published. */
  countOf(alias: string): Promise<number>;
}

export const PUBLIC_RECIPES = Symbol('PUBLIC_RECIPES');
