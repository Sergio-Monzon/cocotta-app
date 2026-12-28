import { parseAliasFormat } from '@cocotta/domain';

import type { RecipeViews } from '../../../recipes/application/use-cases/recipe-view.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type {
  PublicCollection,
  PublicCollections,
  PublicCollectionSummary,
} from '../ports/public-collections.js';

/** A public collection in a list, with the link to its photo, made again in each answer (D-PHOTOS). */
type Card<Summary extends PublicCollectionSummary> = Omit<Summary, 'photoKey'> & {
  photo: string | null;
};
type SharedSummary = PublicCollectionSummary & Pick<PublicCollection, 'alias'>;

/** The collections that anyone reads: one (c11), those of a profile (c10) and those of Explorar. */
export class ReadPublicCollections {
  constructor(
    private readonly collections: PublicCollections,
    private readonly views: RecipeViews,
  ) {}

  async one(id: string): Promise<PublicCollection> {
    const collection = await this.collections.find(id);
    if (collection === undefined) throw new CodedError(CODES.COLLECTION_NOT_FOUND);
    return collection;
  }

  async newest(
    after?: string,
  ): Promise<{ collections: Card<SharedSummary>[]; next: string | null }> {
    const { collections, next } = await this.collections.newest(after);
    return { collections: await this.cards(collections), next };
  }

  async ofAlias(written: string): Promise<Card<PublicCollectionSummary>[]> {
    const parsed = parseAliasFormat(written);
    // Nobody can have it, so nobody has published anything with it.
    return parsed.ok ? this.cards(await this.collections.list(parsed.alias)) : [];
  }

  private cards<Summary extends PublicCollectionSummary>(
    collections: readonly Summary[],
  ): Promise<Card<Summary>[]> {
    return Promise.all(
      collections.map(async ({ photoKey, ...collection }) => ({
        ...collection,
        photo: await this.views.smallPhoto(photoKey),
      })),
    );
  }
}
