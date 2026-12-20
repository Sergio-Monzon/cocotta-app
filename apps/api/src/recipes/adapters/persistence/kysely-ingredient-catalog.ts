import type { Allergen } from '@cocotta/domain';
import { sql, type Kysely } from 'kysely';

import type { Database } from '../../../shared/database/database.js';
import type {
  FoundIngredient,
  IngredientCatalog,
} from '../../application/ports/ingredient-catalog.js';

/**
 * How much a name has to look like the text to be offered for a typing mistake, from 0 to 1: the
 * default of `pg_trgm`. At 0.3, «manteca» still offers Mantequilla, which has milk and is what that
 * word means in Argentina.
 */
const LOOKS_LIKE_IT = 0.3;

/** The port on the tables `ingredients` and `ingredient_names` (ADR-0015). */
export class KyselyIngredientCatalog implements IngredientCatalog {
  constructor(private readonly db: Kysely<Database>) {}

  async search(key: string, limit: number): Promise<FoundIngredient[]> {
    // `starts_with` and `strpos` take the text as it is, so a «%» is a character and not a pattern.
    // Each ingredient comes by its best name, its own one if both fit as well, and only then do the
    // ingredients go in order. What is called so goes before what is also called so, but for a typing
    // mistake, where the closest name goes first and being its own one only breaks a tie.
    const { rows } = await sql<{
      name: string;
      matched_name: string;
      contains: Allergen[];
      may_contain: Allergen[];
    }>`
      with fits as (
        select
          ingredients.id,
          ingredients.name,
          ingredients.contains,
          ingredients.may_contain,
          names.name as matched_name,
          names.key,
          names.name = ingredients.name as is_own_name,
          case
            when names.key = ${key} then 0
            when starts_with(names.key, ${key}) then 1
            when strpos(' ' || names.key, ' ' || ${key}) > 0 then 2
            else 3
          end as place,
          greatest(similarity(names.key, ${key}), strict_word_similarity(${key}, names.key))
            as likeness
        from ingredient_names as names
        join ingredients on ingredients.id = names.ingredient_id
      ),
      best as (
        select distinct on (id) *
        from fits
        where place < 3 or likeness >= ${LOOKS_LIKE_IT}
        order by id, place, is_own_name desc, likeness desc, length(key), key
      )
      select name, matched_name, contains, may_contain
      from best
      order by
        place,
        (place < 3 and is_own_name) desc,
        likeness desc,
        is_own_name desc,
        length(key),
        key
      limit ${limit}
    `.execute(this.db);
    return rows.map((row) => ({
      name: row.name,
      matchedName: row.matched_name === row.name ? null : row.matched_name,
      contains: row.contains,
      mayContain: row.may_contain,
    }));
  }
}
