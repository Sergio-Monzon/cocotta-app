import { parseAliasFormat } from '@cocotta/domain';

import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type {
  PublicCollection,
  PublicCollectionPage,
  PublicCollections,
  PublicCollectionSummary,
} from '../ports/public-collections.js';

/** The collections that anyone reads: one (c11), those of a profile (c10) and those of Explorar. */
export class ReadPublicCollections {
  constructor(private readonly collections: PublicCollections) {}

  async one(id: string): Promise<PublicCollection> {
    const collection = await this.collections.find(id);
    if (collection === undefined) throw new CodedError(CODES.COLLECTION_NOT_FOUND);
    return collection;
  }

  newest(after?: string): Promise<PublicCollectionPage> {
    return this.collections.newest(after);
  }

  async ofAlias(written: string): Promise<PublicCollectionSummary[]> {
    const parsed = parseAliasFormat(written);
    // Nobody can have it, so nobody has published anything with it.
    return parsed.ok ? this.collections.list(parsed.alias) : [];
  }
}
