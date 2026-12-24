import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import type { CollectionRepository, CollectionSummary } from '../ports/collection-repository.js';

/** Every collection of the account, the last one created first (c1). */
export class ListMyCollections {
  constructor(private readonly collections: CollectionRepository) {}

  execute(account: SignedInAccount): Promise<CollectionSummary[]> {
    return this.collections.list(account.id);
  }

  /** The same ones, with whether each one has a recipe (c4 and c5). */
  executeFor(
    account: SignedInAccount,
    recipeId: string,
  ): Promise<(CollectionSummary & { hasRecipe: boolean })[]> {
    return this.collections.listFor(account.id, recipeId);
  }
}
