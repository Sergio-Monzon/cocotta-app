import type { CollectionFields } from '@cocotta/domain';

import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { CollectionRepository } from '../ports/collection-repository.js';
import { collectionToStore } from './collection-input.js';
import type { CollectionView, GetMyCollection } from './get-my-collection.js';

/** Its name, its description and who sees it, all at once (UXP-4). Its recipes stay as they are. */
export class ReplaceCollection {
  constructor(
    private readonly collections: CollectionRepository,
    private readonly getMyCollection: GetMyCollection,
  ) {}

  async execute(
    account: SignedInAccount,
    id: string,
    fields: CollectionFields,
  ): Promise<CollectionView> {
    if (!(await this.collections.replace(account.id, id, collectionToStore(fields)))) {
      throw new CodedError(CODES.COLLECTION_NOT_FOUND);
    }
    return this.getMyCollection.execute(account, id);
  }
}
