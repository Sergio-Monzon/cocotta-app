import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { RecipeRepository } from '../ports/recipe-repository.js';
import type { EmptyPhotoBin } from './empty-photo-bin.js';

/** Deletes a recipe of the account for good, with its photo: nothing undoes it (rc6 of G2 § 16). */
export class DeleteRecipe {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly bin: EmptyPhotoBin,
  ) {}

  async execute(account: SignedInAccount, id: string): Promise<void> {
    if (!(await this.recipes.delete(account.id, id))) {
      throw new CodedError(CODES.RECIPE_NOT_FOUND);
    }
    await this.bin.execute();
  }
}
