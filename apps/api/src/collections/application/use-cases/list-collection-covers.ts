import type { RecipeViews } from '../../../recipes/application/use-cases/recipe-view.js';
import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type {
  CollectionCover,
  CollectionCoverPage,
  CollectionRepository,
} from '../ports/collection-repository.js';

/** Such a page, with the link to each photo, made again in each answer (D-PHOTOS). */
interface CoverPageView extends Pick<CollectionCoverPage, 'next'> {
  readonly covers: (Omit<CollectionCover, 'photoKey'> & { readonly photo: string })[];
}

/** The recipes that can represent a collection of the account, the one that does it now first (T7i). */
export class ListCollectionCovers {
  constructor(
    private readonly collections: CollectionRepository,
    private readonly views: RecipeViews,
  ) {}

  async execute(account: SignedInAccount, id: string, after?: string): Promise<CoverPageView> {
    const page = await this.collections.covers(account.id, id, after);
    if (page === undefined) throw new CodedError(CODES.COLLECTION_NOT_FOUND);
    return {
      covers: await Promise.all(
        page.covers.map(async ({ photoKey, ...cover }) => ({
          ...cover,
          photo: await this.views.smallPhoto(photoKey),
        })),
      ),
      next: page.next,
    };
  }
}
