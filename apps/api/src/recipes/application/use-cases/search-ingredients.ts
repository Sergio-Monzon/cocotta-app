import { ingredientKey } from '@cocotta/domain';

import type { FoundIngredient, IngredientCatalog } from '../ports/ingredient-catalog.js';

/** As many as fit in the sheet of a phone without hiding «Usar «…» tal cual» (rc10 of G2 § 16). */
const MAX_RESULTS = 10;

/** Finds in the curated list what a person is writing (TEC-1 and TEC-2). */
export class SearchIngredients {
  constructor(private readonly catalog: IngredientCatalog) {}

  async execute(text: string): Promise<FoundIngredient[]> {
    const key = ingredientKey(text);
    if (key === '') return [];
    return this.catalog.search(key, MAX_RESULTS);
  }
}
