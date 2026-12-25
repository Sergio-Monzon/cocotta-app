import type { Allergen } from '@cocotta/domain';
import { sql, type ExpressionBuilder, type Kysely } from 'kysely';
import { jsonArrayFrom } from 'kysely/helpers/postgres';

import type { Database } from '../../../shared/database/database.js';
import type {
  PublicRecipe,
  PublicRecipeFilter,
  PublicRecipePage,
  PublicRecipes,
} from '../../application/ports/public-recipes.js';
import { UUID } from '../../../shared/database/uuid.js';

const PAGE_SIZE = 20;

/**
 * The port on the views `public_recipes` and `public_recipe_ingredients`, and on no table: what is
 * private is not in them (ADR-0018 § 1). Each recipe comes with its ingredients in one statement, which
 * sees one instant: with two, a recipe that becomes private in between would arrive with no
 * ingredients, and so with no allergens.
 */
export class KyselyPublicRecipes implements PublicRecipes {
  constructor(private readonly db: Kysely<Database>) {}

  async list({ after, ...filter }: PublicRecipeFilter): Promise<PublicRecipePage> {
    let query = this.db
      .selectFrom('public_recipes as recipe')
      .select(['id', 'alias', 'title', 'total_minutes', 'difficulty', 'photo_key'])
      .select('added_allergens')
      // Whole microseconds, as Postgres keeps them: a `Date` would lose three digits, and the next
      // page would skip a recipe or say it twice.
      .select(sql<string>`(extract(epoch from published_at) * 1000000)::bigint::text`.as('micros'))
      .select((eb) =>
        jsonArrayFrom(
          eb
            .selectFrom('public_recipe_ingredients as line')
            .select(['line.linked', 'line.contains', 'line.added_allergens'])
            .whereRef('line.recipe_id', '=', 'recipe.id')
            .orderBy('line.position'),
        ).as('lines'),
      )
      .orderBy('published_at', 'desc')
      .orderBy('id', 'desc')
      // One more, to know whether there is another page.
      .limit(PAGE_SIZE + 1);
    query = query.where(fits(filter));
    if (after !== undefined) {
      const [micros, id] = after.split('_');
      query = query.where(
        sql<boolean>`(published_at, id) < ('epoch'::timestamptz + ${micros}::bigint * interval '1 microsecond', ${id}::uuid)`,
      );
    }
    const rows = await query.execute();

    const page = rows.slice(0, PAGE_SIZE);
    const last = page.at(-1);
    return {
      recipes: page.map((row) => ({
        id: row.id,
        alias: row.alias,
        title: row.title,
        totalMinutes: row.total_minutes,
        difficulty: row.difficulty,
        photoKey: row.photo_key,
        addedAllergens: row.added_allergens,
        ingredients: row.lines.map(({ linked, contains, added_allergens: addedAllergens }) => ({
          linked,
          contains,
          addedAllergens,
        })),
      })),
      next: rows.length > PAGE_SIZE && last !== undefined ? `${last.micros}_${last.id}` : null,
    };
  }

  async find(id: string): Promise<PublicRecipe | undefined> {
    if (!UUID.test(id)) return undefined;
    const row = await this.db
      .selectFrom('public_recipes as recipe')
      .selectAll()
      .select((eb) =>
        jsonArrayFrom(
          eb
            .selectFrom('public_recipe_ingredients as line')
            .select(['line.name', 'line.quantity', 'line.unit', 'line.note', 'line.linked'])
            .select(['line.added_allergens', 'line.contains', 'line.may_contain'])
            .whereRef('line.recipe_id', '=', 'recipe.id')
            .orderBy('line.position'),
        ).as('lines'),
      )
      .where('id', '=', id)
      .executeTakeFirst();
    if (row === undefined) return undefined;
    return {
      id: row.id,
      alias: row.alias,
      title: row.title,
      steps: row.steps,
      servings: row.servings,
      activeMinutes: row.active_minutes,
      totalMinutes: row.total_minutes,
      difficulty: row.difficulty,
      photoAlt: row.photo_alt,
      photoKey: row.photo_key,
      addedAllergens: row.added_allergens,
      ingredients: row.lines.map((line) => ({
        name: line.name,
        // Inside JSON, a `numeric` is a number and not the text that `pg` gives.
        quantity: line.quantity,
        unit: line.unit,
        note: line.note,
        addedAllergens: line.added_allergens,
        linked: line.linked,
        contains: line.contains,
        mayContain: line.may_contain,
      })),
    };
  }

  async count(filter: Omit<PublicRecipeFilter, 'after'>): Promise<number> {
    const { count } = await this.db
      .selectFrom('public_recipes as recipe')
      .select(sql<number>`count(*)::int`.as('count'))
      .where(fits(filter))
      .executeTakeFirstOrThrow();
    return count;
  }

  async hasCollections(alias: string): Promise<boolean> {
    const row = await this.db
      .selectFrom('public_collections as collection')
      .innerJoin('public_collection_recipes as saved', 'saved.collection_id', 'collection.id')
      .select('collection.id')
      .where('collection.alias', '=', alias)
      .limit(1)
      .executeTakeFirst();
    return row !== undefined;
  }
}

type OnRecipe = ExpressionBuilder<Database & { recipe: Database['public_recipes'] }, 'recipe'>;

/** Whether a recipe is one of those that the filter asks for. Every part of it counts. */
const fits =
  ({
    words,
    maxMinutes,
    difficulties,
    without,
    alias,
    collection,
  }: Omit<PublicRecipeFilter, 'after'>) =>
  (eb: OnRecipe) =>
    eb.and([
      ...(words ?? []).map((word) => {
        // «sin azucar» is one of them: its words go together and in that order.
        const asked = sql`phraseto_tsquery('recipe_search', ${word})`;
        // The recipes of each word, in two searches that go to their index, and not every recipe with a
        // question about its ingredients.
        return eb(
          'recipe.id',
          'in',
          eb
            .selectFrom('public_recipes')
            .select('id')
            .where(sql<boolean>`recipe_words(title) @@ ${asked}`)
            .union(
              eb
                .selectFrom('public_recipe_ingredients')
                .select('recipe_id as id')
                .where(sql<boolean>`recipe_words(name) @@ ${asked}`),
            ),
        );
      }),
      ...(maxMinutes === undefined ? [] : [eb('recipe.total_minutes', '<=', maxMinutes)]),
      ...(difficulties === undefined ? [] : [eb('recipe.difficulty', 'in', difficulties)]),
      ...(alias === undefined ? [] : [eb('recipe.alias', '=', alias)]),
      ...(collection === undefined ? [] : [isIn(eb, collection)]),
      ...(without === undefined ? [] : [hasNone(eb, without)]),
    ]);

/** Of a private collection, as of one that never was, there are none: the view does not have it. */
const isIn = (eb: OnRecipe, collection: string) =>
  UUID.test(collection)
    ? eb(
        'recipe.id',
        'in',
        eb
          .selectFrom('public_collection_recipes')
          .select('recipe_id')
          .where('collection_id', '=', collection),
      )
    : eb.lit(false);

/** The filter of allergens (S5): what `declareAllergens` says of the recipe has none of them. */
function hasNone(eb: OnRecipe, allergens: readonly Allergen[]) {
  const any = sql`${[...allergens]}::text[]`;
  return eb.and([
    sql<boolean>`not recipe.added_allergens && ${any}`,
    eb.not(
      eb.exists(
        eb
          .selectFrom('public_recipe_ingredients as line')
          .select('line.recipe_id')
          .whereRef('line.recipe_id', '=', 'recipe.id')
          .where((line) =>
            line.or([
              line('line.linked', '=', false),
              sql<boolean>`line.contains && ${any}`,
              sql<boolean>`line.added_allergens && ${any}`,
            ]),
          ),
      ),
    ),
  ]);
}
