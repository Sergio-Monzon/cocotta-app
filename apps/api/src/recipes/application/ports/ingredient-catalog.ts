import type { Allergen } from '@cocotta/domain';

/** An ingredient of the curated list, found by one of its names. */
export interface FoundIngredient {
  name: string;
  /** The other name that fitted, or null if it was its own. */
  matchedName: string | null;
  /** What it always has (D-ALLERGENLOCK). */
  contains: Allergen[];
  /** What some brands have (D-INGLABEL). */
  mayContain: Allergen[];
}

/** The curated list of ingredients (ADR-0015). */
export interface IngredientCatalog {
  /**
   * The ingredients whose names fit `key`, which is an `ingredientKey`, each one once and the best
   * first: that very name, the names that start with it, the ones with a word that does, and the
   * ones that only look like it, for a typing mistake.
   */
  search(key: string, limit: number): Promise<FoundIngredient[]>;
}

export const INGREDIENT_CATALOG = Symbol('INGREDIENT_CATALOG');
