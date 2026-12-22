import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CODES } from '../../../shared/errors/codes.js';
import { RetryLaterError } from '../../../shared/errors/retry-later-error.js';
import type { RecipeRepository } from '../ports/recipe-repository.js';
import { recipeToStore, type RecipeInput } from './recipe-input.js';
import { secondsUntilFree } from './daily-quota.js';
import type { RecipeView, RecipeViews } from './recipe-view.js';

/**
 * New recipes of an account in 24 hours (D-RATELIMIT, ADR-0017). Far more than anyone writes, and few
 * enough that the public account of the README cannot fill the database of everyone. There is no limit
 * on how many it has (D-NORECIPECAP), and deleting one gives its place back: what fills the database is
 * what stays in it.
 */
export const RECIPES_PER_DAY = 50;

/** Saves a new private recipe of the account, also halfway (UXP-1). */
export class CreateRecipe {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly views: RecipeViews,
  ) {}

  async execute(account: SignedInAccount, input: RecipeInput): Promise<RecipeView> {
    const recipe = recipeToStore(input);
    const wait = secondsUntilFree(await this.recipes.createdInLastDay(account.id), RECIPES_PER_DAY);
    if (wait !== undefined) throw new RetryLaterError(CODES.RECIPES_DAILY_FULL, wait);
    return this.views.recipe(await this.recipes.create(account.id, recipe));
  }
}
