import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { CollectionRepository, CollectionSummary } from '../ports/collection-repository.js';
import { collectionToStore } from './collection-input.js';
import { checkQuota } from './collection-quota.js';

/** What the sheet of c5 changes, all of it at once or nothing (UXP-5). */
export class SaveInCollections {
  constructor(private readonly collections: CollectionRepository) {}

  async execute(
    account: SignedInAccount,
    recipeId: string,
    {
      add,
      remove,
      create: name,
    }: {
      readonly add: readonly string[];
      readonly remove: readonly string[];
      /** The name of a new one, which starts private (c6b). */
      readonly create?: string | undefined;
    },
  ): Promise<(CollectionSummary & { hasRecipe: boolean })[]> {
    const create =
      name === undefined ? undefined : collectionToStore({ name, description: '', public: false });
    if (create !== undefined) await checkQuota(this.collections, account.id);
    const result = await this.collections.save(account.id, recipeId, { add, remove, create });
    if (result === 'no_collection') throw new CodedError(CODES.COLLECTION_NOT_FOUND);
    if (result === 'no_recipe') throw new CodedError(CODES.RECIPE_NOT_FOUND);
    return this.collections.listFor(account.id, recipeId);
  }
}
