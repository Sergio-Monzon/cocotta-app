import type { CollectionFields } from '@cocotta/domain';
import { sql, type ExpressionBuilder, type Kysely } from 'kysely';
import { jsonArrayFrom } from 'kysely/helpers/postgres';

import type { Database } from '../../../shared/database/database.js';
import { comesAfter, microsOf, PAGE_LIMIT, pageOf } from '../../../shared/database/pages.js';
import { UUID } from '../../../shared/database/uuid.js';
import type {
  CollectedRecipe,
  CollectionChanges,
  CollectionCoverPage,
  CollectionReplacement,
  CollectionRepository,
  CollectionSummary,
  StoredCollection,
} from '../../application/ports/collection-repository.js';

/** The port on the tables `collections` and `collection_recipes` (ADR-0019). */
export class KyselyCollectionRepository implements CollectionRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async list(accountId: string): Promise<CollectionSummary[]> {
    const rows = await this.summaries(accountId).execute();
    return rows.map(summaryOf);
  }

  async listFor(
    accountId: string,
    recipeId: string,
  ): Promise<(CollectionSummary & { hasRecipe: boolean })[]> {
    // An id that is not one is in no collection.
    const saved = UUID.test(recipeId) ? recipeId : null;
    const rows = await this.summaries(accountId)
      .select((eb) =>
        eb
          .exists(
            eb
              .selectFrom('collection_recipes as saved')
              .select('saved.recipe_id')
              .whereRef('saved.collection_id', '=', 'collection.id')
              .where('saved.recipe_id', '=', saved),
          )
          .as('has_recipe'),
      )
      .execute();
    return rows.map((row) => ({ ...summaryOf(row), hasRecipe: Boolean(row.has_recipe) }));
  }

  async find(accountId: string, id: string, after?: string): Promise<StoredCollection | undefined> {
    if (!UUID.test(id)) return undefined;
    const collection = await this.summaries(accountId)
      .select('collection.description')
      .where('collection.id', '=', id)
      .executeTakeFirst();
    if (collection === undefined) return undefined;
    return {
      ...summaryOf(collection),
      description: collection.description,
      ...(await this.recipesOf(accountId, id, after)),
    };
  }

  async covers(
    accountId: string,
    id: string,
    after?: string,
  ): Promise<CollectionCoverPage | undefined> {
    if (!UUID.test(id)) return undefined;
    const collection = await this.db
      .selectFrom('collections')
      .select('id')
      .where('id', '=', id)
      .where('account_id', '=', accountId)
      .executeTakeFirst();
    if (collection === undefined) return undefined;
    let query = this.db
      .with('serving', (db) =>
        db
          .selectFrom('collection_recipes as saved')
          .innerJoin('collections as collection', 'collection.id', 'saved.collection_id')
          .innerJoin('recipes as recipe', 'recipe.id', 'saved.recipe_id')
          .leftJoin('accounts as author', 'author.id', 'recipe.account_id')
          .select(['saved.recipe_id', 'saved.added_at', 'recipe.title', 'author.alias'])
          .select(sql<string>`recipe.photo_key`.as('photo_key'))
          .select(
            sql<boolean>`saved.recipe_id is not distinct from collection.cover_recipe_id`.as(
              'is_cover',
            ),
          )
          .where('collection.id', '=', id)
          .where('recipe.published_at', 'is not', null)
          .where('recipe.photo_key', 'is not', null),
      )
      // The one that everyone sees, with the order of `KyselyPublicCollections`.
      .with('now', (db) =>
        db
          .selectFrom('serving')
          .select('recipe_id')
          .orderBy('is_cover', 'desc')
          .orderBy('added_at')
          .orderBy('recipe_id')
          .limit(1),
      )
      .selectFrom('serving')
      .innerJoin('now', (join) => join.onTrue())
      .select(['serving.recipe_id', 'serving.title', 'serving.alias', 'serving.photo_key'])
      .select(microsOf('serving.added_at').as('micros'))
      .orderBy(sql`serving.recipe_id = now.recipe_id`, 'desc')
      .orderBy('serving.added_at', 'desc')
      .orderBy('serving.recipe_id', 'desc')
      .limit(PAGE_LIMIT);
    if (after !== undefined) {
      query = query
        .where(comesAfter(after, 'serving.added_at', 'serving.recipe_id'))
        // It was the first one of the first page.
        .whereRef('serving.recipe_id', '<>', 'now.recipe_id');
    }
    const { page, next } = pageOf(await query.execute(), (row) => row.recipe_id);
    return {
      covers: page.map((row) => ({
        id: row.recipe_id,
        title: row.title,
        alias: row.alias,
        photoKey: row.photo_key,
      })),
      next,
    };
  }

  async createdInLastDay(accountId: string): Promise<readonly number[]> {
    // Counted by the clock of the database, which also wrote `created_at`.
    const rows = await this.db
      .selectFrom('collections')
      .select(sql<string>`extract(epoch from created_at + interval '1 day' - now())`.as('left'))
      .where('account_id', '=', accountId)
      .where('created_at', '>', sql<Date>`now() - interval '1 day'`)
      .orderBy('created_at')
      .execute();
    return rows.map(({ left }) => Number(left));
  }

  create(accountId: string, collection: CollectionFields): Promise<string> {
    return insert(this.db, accountId, collection);
  }

  async replace(
    accountId: string,
    id: string,
    { cover, ...collection }: CollectionReplacement,
  ): Promise<boolean> {
    if (!UUID.test(id)) return false;
    const updated = await this.db
      .updateTable('collections')
      .set({
        ...columnsOf(collection),
        ...(cover === undefined ? {} : { cover_recipe_id: cover }),
      })
      .where('id', '=', id)
      .where('account_id', '=', accountId)
      .returning('id')
      .executeTakeFirst();
    return updated !== undefined;
  }

  async delete(accountId: string, id: string): Promise<boolean> {
    if (!UUID.test(id)) return false;
    const deleted = await this.db
      .deleteFrom('collections')
      .where('id', '=', id)
      .where('account_id', '=', accountId)
      .returning('id')
      .executeTakeFirst();
    return deleted !== undefined;
  }

  save(
    accountId: string,
    recipeId: string,
    { add, remove, create }: CollectionChanges,
  ): Promise<'saved' | 'no_collection' | 'no_recipe'> {
    return this.db.transaction().execute(async (trx) => {
      if (!(await ownsAll(trx, accountId, [...add, ...remove]))) return 'no_collection';
      if (add.length > 0 || create !== undefined) {
        if (!(await canSee(trx, accountId, recipeId))) return 'no_recipe';
      }
      if (remove.length > 0 && UUID.test(recipeId)) {
        await trx
          .deleteFrom('collection_recipes')
          .where('recipe_id', '=', recipeId)
          .where('collection_id', 'in', remove)
          .execute();
      }
      const into = [
        ...add,
        ...(create === undefined ? [] : [await insert(trx, accountId, create)]),
      ];
      if (into.length > 0) {
        await trx
          .insertInto('collection_recipes')
          .values(into.map((id) => ({ collection_id: id, recipe_id: recipeId })))
          // It was already there, from another tab.
          .onConflict((conflict) => conflict.doNothing())
          .execute();
      }
      return 'saved';
    });
  }

  private summaries(accountId: string) {
    return this.db
      .selectFrom('collections as collection')
      .select(['collection.id', 'collection.name', 'collection.is_public'])
      .select((eb) =>
        eb
          .selectFrom('collection_recipes as saved')
          .select(sql<number>`count(*)::int`.as('count'))
          .whereRef('saved.collection_id', '=', 'collection.id')
          .as('recipe_count'),
      )
      .where('collection.account_id', '=', accountId)
      .orderBy('collection.created_at', 'desc')
      .orderBy('collection.id');
  }

  /**
   * Each recipe comes with its ingredients in one statement, as in `KyselyPublicRecipes`: with two, one
   * that becomes private in between would arrive with no allergens.
   */
  private async recipesOf(
    accountId: string,
    id: string,
    after: string | undefined,
  ): Promise<Pick<StoredCollection, 'recipes' | 'next'>> {
    let query = this.db
      .selectFrom('collection_recipes as saved')
      .leftJoin('recipes as recipe', (join) =>
        join.onRef('recipe.id', '=', 'saved.recipe_id').on(visibleTo(accountId)),
      )
      .leftJoin('accounts as author', 'author.id', 'recipe.account_id')
      .select(['saved.recipe_id', 'author.alias', microsOf('saved.added_at').as('micros')])
      .select(['recipe.account_id', 'recipe.published_at', 'recipe.title', 'recipe.total_minutes'])
      .select(['recipe.difficulty', 'recipe.photo_key', 'recipe.added_allergens'])
      .select((eb) =>
        jsonArrayFrom(
          eb
            .selectFrom('recipe_ingredients as line')
            .leftJoin('ingredients', 'ingredients.id', 'line.ingredient_id')
            .select(['line.ingredient_id', 'line.added_allergens', 'ingredients.contains'])
            .whereRef('line.recipe_id', '=', 'recipe.id')
            .orderBy('line.position'),
        ).as('lines'),
      )
      .where('saved.collection_id', '=', id)
      .orderBy('saved.added_at', 'desc')
      .orderBy('saved.recipe_id', 'desc')
      .limit(PAGE_LIMIT);
    if (after !== undefined) {
      query = query.where(comesAfter(after, 'saved.added_at', 'saved.recipe_id'));
    }
    const { page, next } = pageOf(await query.execute(), (row) => row.recipe_id);
    const recipes = page.map((row): CollectedRecipe => ({
      id: row.recipe_id,
      recipe:
        // The join found no recipe, or none that this account can see.
        row.title === null
          ? null
          : {
              title: row.title,
              alias: row.alias,
              totalMinutes: row.total_minutes,
              difficulty: row.difficulty,
              photoKey: row.photo_key,
              addedAllergens: row.added_allergens ?? [],
              ingredients: row.lines.map((line) => ({
                linked: line.ingredient_id !== null,
                contains: line.contains ?? [],
                addedAllergens: line.added_allergens,
              })),
              own: row.account_id === accountId,
              published: row.published_at !== null,
            },
    }));
    return { recipes, next };
  }
}

type OnRecipe = ExpressionBuilder<{ recipe: Database['recipes'] }, 'recipe'>;

/**
 * What an account can see: everything public, and its own. The one place that says it for the
 * collections, both to put a recipe in and to show it.
 */
const visibleTo = (accountId: string) => (eb: OnRecipe) =>
  eb.or([eb('recipe.published_at', 'is not', null), eb('recipe.account_id', '=', accountId)]);

async function canSee(db: Kysely<Database>, accountId: string, recipeId: string): Promise<boolean> {
  if (!UUID.test(recipeId)) return false;
  const row = await db
    .selectFrom('recipes as recipe')
    .select('recipe.id')
    .where('recipe.id', '=', recipeId)
    .where(visibleTo(accountId))
    .executeTakeFirst();
  return row !== undefined;
}

/**
 * Whether every id is a collection of the account. Until this transaction ends, none of them can be
 * deleted, and another save of any of them waits: at once, each could wait for the other for ever.
 */
async function ownsAll(
  trx: Kysely<Database>,
  accountId: string,
  written: readonly string[],
): Promise<boolean> {
  const ids = [...new Set(written.map((id) => id.toLowerCase()))];
  if (ids.length === 0) return true;
  if (!ids.every((id) => UUID.test(id))) return false;
  const rows = await trx
    .selectFrom('collections')
    .select('id')
    .where('id', 'in', ids)
    .where('account_id', '=', accountId)
    // Always in the same order, for the same reason.
    .orderBy('id')
    .forNoKeyUpdate()
    .execute();
  return rows.length === ids.length;
}

async function insert(
  db: Kysely<Database>,
  accountId: string,
  collection: CollectionFields,
): Promise<string> {
  const { id } = await db
    .insertInto('collections')
    .values({ account_id: accountId, ...columnsOf(collection) })
    .returning('id')
    .executeTakeFirstOrThrow();
  return id;
}

const columnsOf = (collection: CollectionFields) => ({
  name: collection.name,
  description: collection.description,
  is_public: collection.public,
});

const summaryOf = (row: {
  id: string;
  name: string;
  is_public: boolean;
  recipe_count: number | null;
}): CollectionSummary => ({
  id: row.id,
  name: row.name,
  public: row.is_public,
  recipeCount: row.recipe_count ?? 0,
});
