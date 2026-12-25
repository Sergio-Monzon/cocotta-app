import type { CollectionFields } from '@cocotta/domain';

import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import type { CollectionRepository } from '../ports/collection-repository.js';
import { collectionToStore } from './collection-input.js';
import { checkQuota } from './collection-quota.js';
import type { CollectionView } from './get-my-collection.js';

/** A new collection of the account, with no recipes yet (UXP-4). */
export class CreateCollection {
  constructor(private readonly collections: CollectionRepository) {}

  async execute(account: SignedInAccount, fields: CollectionFields): Promise<CollectionView> {
    const collection = collectionToStore(fields);
    await checkQuota(this.collections, account.id);
    const id = await this.collections.create(account.id, collection);
    return { id, ...collection, recipeCount: 0, recipes: [], next: null };
  }
}
