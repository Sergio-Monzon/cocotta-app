import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { RecipeRepository } from '../ports/recipe-repository.js';

/** Deletes a recipe of the account for good: there is no bin (rc6 of G2 § 16). */
export class DeleteRecipe {
  constructor(private readonly recipes: RecipeRepository) {}

  async execute(account: SignedInAccount, id: string): Promise<void> {
    if (!(await this.recipes.delete(account.id, id))) {
      throw new CodedError(CODES.RECIPE_NOT_FOUND);
    }
  }
}
