import { sql, type Kysely } from 'kysely';

import type { Database } from '../../../shared/database/database.js';
import { comesAfter, microsOf, PAGE_LIMIT, pageOf } from '../../../shared/database/pages.js';
import { UUID } from '../../../shared/database/uuid.js';
import type {
  PublicCollection,
  PublicCollectionPage,
  PublicCollections,
  PublicCollectionSummary,
} from '../../application/ports/public-collections.js';

/**
 * The port on the views `public_collections` and `public_collection_recipes`, and on no table: what is
 * private is not in them (ADR-0019 § 4). Every reading leaves out the ones with no public recipe.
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
    const rows = await this.pictured()
      .where('collection.alias', '=', alias)
      .orderBy('collection.created_at', 'desc')
      .orderBy('collection.id')
      .execute();
    return rows.map(summaryOf);
  }

  async newest(after?: string): Promise<PublicCollectionPage> {
    let query = this.pictured()
      .select(microsOf('collection.created_at').as('micros'))
      .orderBy('collection.created_at', 'desc')
      .orderBy('collection.id', 'desc')
      .limit(PAGE_LIMIT);
    if (after !== undefined) {
      query = query.where(comesAfter(after, 'collection.created_at', 'collection.id'));
    }
    const { page, next } = pageOf(await query.execute(), ({ id }) => id);
    return {
      collections: page.map((row) => ({ ...summaryOf(row), alias: row.alias })),
      next,
    };
  }

  /** With the photo of the recipe chosen for it, or of the first one saved, among the public ones with one. */
  private pictured() {
    return this.counted().select((eb) =>
      eb
        .selectFrom('public_collection_recipes as saved')
        .innerJoin('public_recipes as recipe', 'recipe.id', 'saved.recipe_id')
        .select('recipe.photo_key')
        .whereRef('saved.collection_id', '=', 'collection.id')
        .where('recipe.photo_key', 'is not', null)
        .orderBy('saved.is_cover', 'desc')
        .orderBy('saved.added_at')
        .orderBy('saved.recipe_id')
        .limit(1)
        .as('photo_key'),
    );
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
      )
      .where((eb) =>
        eb.exists(
          eb
            .selectFrom('public_collection_recipes as saved')
            .select('saved.recipe_id')
            .whereRef('saved.collection_id', '=', 'collection.id'),
        ),
      );
  }
}

function summaryOf(row: {
  id: string;
  name: string;
  recipe_count: number | null;
  photo_key: string | null;
}): PublicCollectionSummary {
  return {
    id: row.id,
    name: row.name,
    recipeCount: row.recipe_count ?? 0,
    photoKey: row.photo_key,
  };
}
