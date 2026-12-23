import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { RecipeRepository } from '../ports/recipe-repository.js';

/** Makes a recipe of the account private again, or leaves it so (ADR-0018 § 4). */
export class UnpublishRecipe {
  constructor(private readonly recipes: RecipeRepository) {}

  async execute(account: SignedInAccount, id: string): Promise<void> {
    if (!(await this.recipes.unpublish(account.id, id))) {
      throw new CodedError(CODES.RECIPE_NOT_FOUND);
    }
  }
}
