import type { ExpressionBuilder, Kysely } from 'kysely';

import type { Database } from './database.js';
import { UUID } from './uuid.js';

type OnRecipe = ExpressionBuilder<{ recipe: Database['recipes'] }, 'recipe'>;

/**
 * What an account can see: everything public, and its own. The one place that says it for the
 * collections, both to put a recipe in and to show it, and for the marks.
 */
export const visibleTo = (accountId: string) => (eb: OnRecipe) =>
  eb.or([eb('recipe.published_at', 'is not', null), eb('recipe.account_id', '=', accountId)]);

export async function canSee(
  db: Kysely<Database>,
  accountId: string,
  recipeId: string,
): Promise<boolean> {
  if (!UUID.test(recipeId)) return false;
  const row = await db
    .selectFrom('recipes as recipe')
    .select('recipe.id')
    .where('recipe.id', '=', recipeId)
    .where(visibleTo(accountId))
    .executeTakeFirst();
  return row !== undefined;
}
