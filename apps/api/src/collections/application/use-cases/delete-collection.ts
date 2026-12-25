import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { CollectionRepository } from '../ports/collection-repository.js';

/** Deletes a collection of the account, and none of its recipes (UXP-4). */
export class DeleteCollection {
  constructor(private readonly collections: CollectionRepository) {}

  async execute(account: SignedInAccount, id: string): Promise<void> {
    if (!(await this.collections.delete(account.id, id))) {
      throw new CodedError(CODES.COLLECTION_NOT_FOUND);
    }
  }
}
