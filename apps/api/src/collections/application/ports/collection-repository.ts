import type { CollectionFields } from '@cocotta/domain';

import type { PublicRecipeSummary } from '../../../recipes/application/ports/public-recipes.js';

export interface CollectionSummary {
  readonly id: string;
  readonly name: string;
  readonly public: boolean;
  /** Every recipe that it keeps, also the ones that its owner can no longer see. */
  readonly recipeCount: number;
}

/** A recipe of a collection: what its card shows, and nothing if its owner can no longer see it. */
export interface CollectedRecipe {
  readonly id: string;
  readonly recipe:
    | (Omit<PublicRecipeSummary, 'id'> & { readonly own: boolean; readonly published: boolean })
    | null;
}

export interface StoredCollection extends CollectionSummary {
  readonly description: string;
  /** The last one saved first, twenty at most. */
  readonly recipes: readonly CollectedRecipe[];
  /** Where the next page of them starts, or null if this is the last one. */
  readonly next: string | null;
}

/** A recipe that can represent a collection: public, and with a photo. */
export interface CollectionCover {
  readonly id: string;
  readonly title: string;
  /** Of its author, or null once that account was deleted. */
  readonly alias: string | null;
  readonly photoKey: string;
}

export interface CollectionCoverPage {
  /** The one that represents it now first, chosen or not, and then the last one saved first. */
  readonly covers: readonly CollectionCover[];
  readonly next: string | null;
}

/** What replaces a collection. Without `cover`, the recipe that was chosen for its photo stays. */
export interface CollectionReplacement extends CollectionFields {
  readonly cover?: string | undefined;
}

/** What changes for a recipe, all of it at once. */
export interface CollectionChanges {
  readonly add: readonly string[];
  readonly remove: readonly string[];
  readonly create?: CollectionFields | undefined;
}

/**
 * The collections of each account (ADR-0019). Every method takes the account, and one of someone else
 * is as if it did not exist. They keep the id of each recipe, never a copy.
 */
export interface CollectionRepository {
  /** The last one created first. */
  list(accountId: string): Promise<CollectionSummary[]>;
  /** The same ones, and whether each one has the recipe. It never says whether the recipe exists. */
  listFor(
    accountId: string,
    recipeId: string,
  ): Promise<(CollectionSummary & { readonly hasRecipe: boolean })[]>;
  /** With the first page of its recipes, or the one that starts at the `next` of the page before. */
  find(accountId: string, id: string, after?: string): Promise<StoredCollection | undefined>;
  /** The recipes that can represent it, page by page, or nothing if the account has no such collection. */
  covers(accountId: string, id: string, after?: string): Promise<CollectionCoverPage | undefined>;
  /** In how many seconds each one created in the last 24 hours stops counting, soonest first. */
  createdInLastDay(accountId: string): Promise<readonly number[]>;
  create(accountId: string, collection: CollectionFields): Promise<string>;
  /**
   * False if the account has no such collection. A `cover` that cannot represent it is kept as well, and
   * does not count: nobody learns from it whether that recipe exists.
   */
  replace(accountId: string, id: string, collection: CollectionReplacement): Promise<boolean>;
  /** Its recipes stay. False if the account has no such collection. */
  delete(accountId: string, id: string): Promise<boolean>;
  /**
   * Puts a recipe in some collections and takes it out of others, or does nothing at all: one of the
   * collections is not of the account, or it would add a recipe that the account cannot see. Taking out
   * a recipe that is no longer there to be seen always works.
   */
  save(
    accountId: string,
    recipeId: string,
    changes: CollectionChanges,
  ): Promise<'saved' | 'no_collection' | 'no_recipe'>;
}

export const COLLECTION_REPOSITORY = Symbol('COLLECTION_REPOSITORY');
