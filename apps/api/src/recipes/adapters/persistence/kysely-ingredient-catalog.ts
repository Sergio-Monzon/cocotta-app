import type { Kysely } from 'kysely';

import type { Database } from '../../../shared/database/database.js';
import { IngredientIndex } from '../../application/ingredient-index.js';
import type {
  FoundIngredient,
  IngredientCatalog,
} from '../../application/ports/ingredient-catalog.js';

/**
 * The port on the tables `ingredients` and `ingredient_names` (ADR-0015), which it reads once. Only a
 * migration changes them, and each deployment starts the API again after its migrations, so what is in
 * memory is what the database has.
 */
export class KyselyIngredientCatalog implements IngredientCatalog {
  private index: Promise<IngredientIndex> | undefined;

  constructor(private readonly db: Kysely<Database>) {}

  async search(key: string, limit: number): Promise<FoundIngredient[]> {
    // The promise, and not what it gives, so that the first searches at once read the list once.
    this.index ??= this.read();
    try {
      return (await this.index).search(key, limit);
    } catch (failure) {
      // The next search asks again: the database may have been out of reach for a moment.
      this.index = undefined;
      throw failure;
    }
  }

  private async read(): Promise<IngredientIndex> {
    const rows = await this.db
      .selectFrom('ingredient_names as names')
      .innerJoin('ingredients', 'ingredients.id', 'names.ingredient_id')
      .select([
        'ingredients.id',
        'ingredients.name',
        'ingredients.contains',
        'ingredients.may_contain as mayContain',
        'names.name as oneName',
        'names.key',
      ])
      .execute();
    return new IngredientIndex(rows);
  }
}
