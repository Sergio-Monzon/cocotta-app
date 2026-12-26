import type { Allergen, Difficulty } from '@cocotta/domain';

import type { StoredAvatar } from '../../../shared/avatars/avatar.js';
import type { StoredLine, StoredRecipe } from './recipe-repository.js';

/** A published recipe. Its account is not here: only the alias, or null if it was deleted. */
export interface PublicRecipe extends Omit<StoredRecipe, 'published'> {
  readonly alias: string | null;
  /** The image of its author, or null if the account was deleted (D-AVATAR). */
  readonly avatar: StoredAvatar | null;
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
  /** Each one in the title or in an ingredient, from `recipeSearchWords`. */
  readonly words?: readonly string[] | undefined;
  readonly maxMinutes?: number | undefined;
  /** Any of them. */
  readonly difficulties?: readonly Difficulty[] | undefined;
  /** None of these, and nothing that the list does not know, which could have them (ADR-0015). */
  readonly without?: readonly Allergen[] | undefined;
  /** In its stored form. */
  readonly alias?: string | undefined;
  /** The id of a public collection. Of a private one, there are none. */
  readonly collection?: string | undefined;
  /** The `next` of the page before. */
  readonly after?: string | undefined;
}

/** Who published something, as their page shows them (COM-1). */
export interface PublicProfile {
  readonly avatar: StoredAvatar;
  readonly recipeCount: number;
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
  /** How many there are in every page together. */
  count(filter: Omit<PublicRecipeFilter, 'after'>): Promise<number>;
  /**
   * Of an alias with a public recipe, or with a public collection that has one, also of other people.
   * `undefined` for any other.
   */
  profile(alias: string): Promise<PublicProfile | undefined>;
}

export const PUBLIC_RECIPES = Symbol('PUBLIC_RECIPES');
