import { ingredientKey } from '@cocotta/domain';

import type { FoundIngredient, IngredientCatalog } from '../ports/ingredient-catalog.js';

/** The most that a person reads through to find the one that they are writing. */
const MAX_RESULTS = 10;

/**
 * The most when no name has the text, and all that is left are names that look like it. The right one
 * of a typing mistake is among them, and «Usar «…»», which goes after them, stays in sight: «pan con
 * nueces» is an ingredient of its own, never a bread with a note (T6e of M4).
 */
const MAX_LOOKALIKES = 3;

/** Whether the name by which it was found has the text, from the start of one of its words. */
function hasText({ name, matchedName }: FoundIngredient, key: string): boolean {
  return ` ${ingredientKey(matchedName ?? name)}`.includes(` ${key}`);
}

/** Finds in the curated list what a person is writing (TEC-1 and TEC-2). */
export class SearchIngredients {
  constructor(private readonly catalog: IngredientCatalog) {}

  async execute(text: string): Promise<FoundIngredient[]> {
    const key = ingredientKey(text);
    if (key === '') return [];
    const found = await this.catalog.search(key, MAX_RESULTS);
    return found.some((one) => hasText(one, key)) ? found : found.slice(0, MAX_LOOKALIKES);
  }
}
