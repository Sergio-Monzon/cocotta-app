import type { Allergen, Difficulty, IngredientLine, RecipeFields } from '@cocotta/domain';

/** A line to store, with the key that finds its ingredient in the curated list. */
export interface LineToStore extends IngredientLine {
  readonly addedAllergens: Allergen[];
  readonly key: string;
}

/** A recipe that the domain has tidied and checked. */
export interface RecipeToStore extends Omit<RecipeFields, 'ingredients'> {
  readonly ingredients: readonly LineToStore[];
}

/** A stored line, with what the list says today about its ingredient. */
export interface StoredLine extends IngredientLine {
  readonly addedAllergens: Allergen[];
  /** Whether the list knows it. */
  readonly linked: boolean;
  readonly contains: Allergen[];
  readonly mayContain: Allergen[];
}

export interface StoredRecipe extends Omit<RecipeToStore, 'ingredients' | 'steps'> {
  readonly id: string;
  /** The random name of its photo, if it has one (ADR-0016). */
  readonly photoKey: string | null;
  /** What v0.4.1 wrote for the whole recipe. Saving it empties them (ADR-0018 § 3). */
  readonly addedAllergens: Allergen[];
  readonly ingredients: StoredLine[];
  readonly steps: string[];
}

/** A recipe as «Mis recetas» shows it. */
export interface RecipeSummary {
  readonly id: string;
  readonly title: string;
  readonly totalMinutes: number | null;
  readonly difficulty: Difficulty | null;
  readonly hasSteps: boolean;
  readonly photoKey: string | null;
}

/**
 * The recipes (ADR-0015). Every method takes the account, and answers for a recipe of someone else
 * as for one that never was: nobody can ask about it without saying who asks.
 */
export interface RecipeRepository {
  create(accountId: string, recipe: RecipeToStore): Promise<StoredRecipe>;
  /**
   * The recipes that the account has and created in the last 24 hours: for each, how many seconds it
   * still counts, soonest first (ADR-0017).
   */
  createdInLastDay(accountId: string): Promise<readonly number[]>;
  /** Replaces the whole recipe at once. `undefined` if the account has no such recipe. */
  replace(accountId: string, id: string, recipe: RecipeToStore): Promise<StoredRecipe | undefined>;
  find(accountId: string, id: string): Promise<StoredRecipe | undefined>;
  /**
   * Gives the recipe a photo whose files are already stored, or takes it out with `null`. The photo
   * it had is discarded in the same change. `undefined` if the account has no such recipe.
   */
  setPhoto(
    accountId: string,
    id: string,
    photoKey: string | null,
  ): Promise<StoredRecipe | undefined>;
  /** The last one saved first. */
  list(accountId: string): Promise<RecipeSummary[]>;
  /** Whether there was such a recipe to delete. */
  delete(accountId: string, id: string): Promise<boolean>;
}

export const RECIPE_REPOSITORY = Symbol('RECIPE_REPOSITORY');
