import { sql, type Kysely } from 'kysely';

import type { Database } from '../../../shared/database/database.js';
import { UUID } from '../../../shared/database/uuid.js';
import type {
  PublicCollection,
  PublicCollections,
  PublicCollectionSummary,
} from '../../application/ports/public-collections.js';

/**
 * The port on the views `public_collections` and `public_collection_recipes`, and on no table: what is
 * private is not in them (ADR-0019 § 4).
 */
export class KyselyPublicCollections implements PublicCollections {
  constructor(private readonly db: Kysely<Database>) {}

  async find(id: string): Promise<PublicCollection | undefined> {
    if (!UUID.test(id)) return undefined;
    const row = await this.counted().where('collection.id', '=', id).executeTakeFirst();
    return (
      row && {
        id: row.id,
        alias: row.alias,
        name: row.name,
        description: row.description,
        recipeCount: row.recipe_count ?? 0,
      }
    );
  }

  async list(alias: string): Promise<PublicCollectionSummary[]> {
    const rows = await this.counted()
      .where('collection.alias', '=', alias)
      .where((eb) =>
        eb.exists(
          eb
            .selectFrom('public_collection_recipes as saved')
            .select('saved.recipe_id')
            .whereRef('saved.collection_id', '=', 'collection.id'),
        ),
      )
      .orderBy('collection.created_at', 'desc')
      .orderBy('collection.id')
      .execute();
    return rows.map((row) => ({ id: row.id, name: row.name, recipeCount: row.recipe_count ?? 0 }));
  }

  private counted() {
    return this.db
      .selectFrom('public_collections as collection')
      .select(['collection.id', 'collection.alias', 'collection.name', 'collection.description'])
      .select((eb) =>
        eb
          .selectFrom('public_collection_recipes as saved')
          .select(sql<number>`count(*)::int`.as('count'))
          .whereRef('saved.collection_id', '=', 'collection.id')
          .as('recipe_count'),
      );
  }
}
