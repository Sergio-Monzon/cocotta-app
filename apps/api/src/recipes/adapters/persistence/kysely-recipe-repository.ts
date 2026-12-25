import type { Allergen } from '@cocotta/domain';
import { sql, type Kysely } from 'kysely';

import type { Database } from '../../../shared/database/database.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type {
  LineToStore,
  RecipeRepository,
  RecipeSummaryPage,
  RecipeToStore,
  StoredRecipe,
} from '../../application/ports/recipe-repository.js';
import { comesAfter, microsOf, PAGE_LIMIT, pageOf } from '../../../shared/database/pages.js';
import { UUID } from '../../../shared/database/uuid.js';

/** The port on the tables `recipes` and `recipe_ingredients` (ADR-0015). */
export class KyselyRecipeRepository implements RecipeRepository {
  constructor(private readonly db: Kysely<Database>) {}

  create(accountId: string, recipe: RecipeToStore): Promise<StoredRecipe> {
    return this.db.transaction().execute(async (trx) => {
      const { id } = await trx
        .insertInto('recipes')
        .values({ account_id: accountId, ...columnsOf(recipe) })
        .returning('id')
        .executeTakeFirstOrThrow();
      await insertLines(trx, id, recipe.ingredients);
      return readAgain(trx, accountId, id);
    });
  }

  async createdInLastDay(accountId: string): Promise<readonly number[]> {
    // Counted by the clock of the database, which also wrote `created_at`.
    const rows = await this.db
      .selectFrom('recipes')
      .select(sql<string>`extract(epoch from created_at + interval '1 day' - now())`.as('left'))
      .where('account_id', '=', accountId)
      .where('created_at', '>', sql<Date>`now() - interval '1 day'`)
      .orderBy('created_at')
      .execute();
    return rows.map(({ left }) => Number(left));
  }

  async replace(
    accountId: string,
    id: string,
    recipe: RecipeToStore,
    check: (saved: StoredRecipe) => void,
  ): Promise<StoredRecipe | undefined> {
    if (!UUID.test(id)) return undefined;
    return this.db.transaction().execute(async (trx) => {
      const saved = await lock(trx, accountId, id);
      if (saved === undefined) return undefined;
      check(saved);
      await trx.updateTable('recipes').set(columnsOf(recipe)).where('id', '=', id).execute();
      await trx.deleteFrom('recipe_ingredients').where('recipe_id', '=', id).execute();
      await insertLines(trx, id, recipe.ingredients);
      return readAgain(trx, accountId, id);
    });
  }

  async publish(
    accountId: string,
    id: string,
    review: (saved: StoredRecipe) => readonly (readonly Allergen[])[],
  ): Promise<StoredRecipe | undefined> {
    if (!UUID.test(id)) return undefined;
    return this.db.transaction().execute(async (trx) => {
      const saved = await lock(trx, accountId, id);
      if (saved === undefined) return undefined;
      for (const [position, allergens] of review(saved).entries()) {
        await trx
          .updateTable('recipe_ingredients')
          .set({ added_allergens: [...allergens] })
          .where('recipe_id', '=', id)
          .where('position', '=', position)
          .execute();
      }
      await trx
        .updateTable('recipes')
        .set({ published_at: sql`coalesce(published_at, now())`, added_allergens: [] })
        .where('id', '=', id)
        .execute();
      return readAgain(trx, accountId, id);
    });
  }

  async unpublish(accountId: string, id: string): Promise<boolean> {
    if (!UUID.test(id)) return false;
    const updated = await this.db
      .updateTable('recipes')
      .set({ published_at: null })
      .where('id', '=', id)
      .where('account_id', '=', accountId)
      .returning('id')
      .executeTakeFirst();
    return updated !== undefined;
  }

  async find(accountId: string, id: string): Promise<StoredRecipe | undefined> {
    return UUID.test(id) ? read(this.db, accountId, id) : undefined;
  }

  async setPhoto(
    accountId: string,
    id: string,
    photoKey: string | null,
  ): Promise<StoredRecipe | undefined> {
    if (!UUID.test(id)) return undefined;
    return this.db.transaction().execute(async (trx) => {
      // The trigger of the table discards the photo that the recipe had.
      const updated = await trx
        .updateTable('recipes')
        .set({ photo_key: photoKey })
        .where('id', '=', id)
        .where('account_id', '=', accountId)
        .returning('id')
        .executeTakeFirst();
      if (updated === undefined) return undefined;
      if (photoKey !== null) await keepPhoto(trx, photoKey);
      return readAgain(trx, accountId, id);
    });
  }

  async list(accountId: string, after?: string): Promise<RecipeSummaryPage> {
    let query = this.db
      .selectFrom('recipes')
      .select(['id', 'title', 'total_minutes', 'difficulty', 'photo_key', 'published_at'])
      .select(sql<boolean>`cardinality(steps) > 0`.as('has_steps'))
      .select(microsOf('updated_at').as('micros'))
      .where('account_id', '=', accountId)
      .orderBy('updated_at', 'desc')
      .orderBy('id', 'desc')
      .limit(PAGE_LIMIT);
    if (after !== undefined) query = query.where(comesAfter(after, 'updated_at', 'id'));
    const { page, next } = pageOf(await query.execute(), ({ id }) => id);
    const { total } = await this.db
      .selectFrom('recipes')
      .select(sql<number>`count(*)::int`.as('total'))
      .where('account_id', '=', accountId)
      .executeTakeFirstOrThrow();
    return {
      recipes: page.map((row) => ({
        id: row.id,
        title: row.title,
        totalMinutes: row.total_minutes,
        difficulty: row.difficulty,
        hasSteps: row.has_steps,
        photoKey: row.photo_key,
        published: row.published_at !== null,
      })),
      next,
      total,
    };
  }

  async delete(accountId: string, id: string): Promise<boolean> {
    if (!UUID.test(id)) return false;
    const deleted = await this.db
      .deleteFrom('recipes')
      .where('id', '=', id)
      .where('account_id', '=', accountId)
      .returning('id')
      .executeTakeFirst();
    return deleted !== undefined;
  }
}

function columnsOf(recipe: RecipeToStore) {
  return {
    title: recipe.title,
    steps: [...recipe.steps],
    servings: recipe.servings,
    active_minutes: recipe.activeMinutes,
    total_minutes: recipe.totalMinutes,
    difficulty: recipe.difficulty,
    // They are of each ingredient now (ADR-0018 § 3).
    added_allergens: [],
    photo_alt: recipe.photoAlt,
  };
}

/** Writes the lines, each one linked to the ingredient that its name means in the list, if any. */
async function insertLines(
  db: Kysely<Database>,
  recipeId: string,
  lines: readonly LineToStore[],
): Promise<void> {
  const keys = lines.map(({ key }) => key);
  const known = await db
    .selectFrom('ingredient_names')
    .select(['key', 'ingredient_id'])
    .where('key', 'in', keys)
    .execute();
  const idOf = new Map(known.map((row) => [row.key, row.ingredient_id]));
  await db
    .insertInto('recipe_ingredients')
    .values(
      lines.map(({ key, name, quantity, unit, note, addedAllergens }, position) => ({
        recipe_id: recipeId,
        position,
        name,
        name_key: key,
        ingredient_id: idOf.get(key) ?? null,
        quantity,
        unit,
        note,
        added_allergens: addedAllergens,
      })),
    )
    .execute();
}

/**
 * The recipe, locked until the transaction ends: another version saved at the same time waits here,
 * so two never mix their lines, and the rules look at what is really saved.
 */
async function lock(
  trx: Kysely<Database>,
  accountId: string,
  id: string,
): Promise<StoredRecipe | undefined> {
  const row = await trx
    .selectFrom('recipes')
    .select('id')
    .where('id', '=', id)
    .where('account_id', '=', accountId)
    .forUpdate()
    .executeTakeFirst();
  return row === undefined ? undefined : read(trx, accountId, id);
}

async function read(
  db: Kysely<Database>,
  accountId: string,
  id: string,
): Promise<StoredRecipe | undefined> {
  const recipe = await db
    .selectFrom('recipes')
    .selectAll()
    .where('id', '=', id)
    .where('account_id', '=', accountId)
    .executeTakeFirst();
  if (recipe === undefined) return undefined;
  const lines = await db
    .selectFrom('recipe_ingredients as line')
    .leftJoin('ingredients', 'ingredients.id', 'line.ingredient_id')
    .select(['line.name', 'line.quantity', 'line.unit', 'line.note', 'line.ingredient_id'])
    .select(['line.added_allergens', 'ingredients.contains', 'ingredients.may_contain'])
    .where('line.recipe_id', '=', id)
    .orderBy('line.position')
    .execute();
  return {
    id: recipe.id,
    title: recipe.title,
    steps: recipe.steps,
    servings: recipe.servings,
    activeMinutes: recipe.active_minutes,
    totalMinutes: recipe.total_minutes,
    difficulty: recipe.difficulty,
    photoAlt: recipe.photo_alt,
    photoKey: recipe.photo_key,
    addedAllergens: recipe.added_allergens,
    published: recipe.published_at !== null,
    ingredients: lines.map((line) => ({
      name: line.name,
      // `numeric` arrives as text, because it can hold more than a number of JavaScript. Seven
      // digits always fit.
      quantity: line.quantity === null ? null : Number(line.quantity),
      unit: line.unit,
      note: line.note,
      addedAllergens: line.added_allergens,
      linked: line.ingredient_id !== null,
      contains: line.contains ?? [],
      mayContain: line.may_contain ?? [],
    })),
  };
}

/**
 * Takes the note that `DiscardedPhotos.expect` left, now that a recipe uses the photo. If the note is
 * gone, the files are gone too: the upload took more than its hour, and the recipe stays as it was.
 */
async function keepPhoto(trx: Kysely<Database>, photoKey: string): Promise<void> {
  const note = await trx
    .deleteFrom('discarded_photos')
    .where('key', '=', photoKey)
    .returning('key')
    .executeTakeFirst();
  if (note === undefined) throw new CodedError(CODES.PHOTO_STORAGE_UNAVAILABLE);
}

/** The recipe that this same transaction has just written. */
async function readAgain(
  trx: Kysely<Database>,
  accountId: string,
  id: string,
): Promise<StoredRecipe> {
  const recipe = await read(trx, accountId, id);
  if (recipe === undefined) throw new CodedError(CODES.RECIPE_NOT_FOUND);
  return recipe;
}
