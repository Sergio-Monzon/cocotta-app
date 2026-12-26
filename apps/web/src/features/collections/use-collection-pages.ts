import type { PublicCollectionPageResponse } from '@cocotta/contracts';

import { usePages, type MorePages, type PageOf } from '../recipes/use-pages';
import { loadPublicCollections, type Dependencies } from './collections';

/** A public collection, and whose it is. */
export type SharedCollection = PublicCollectionPageResponse['collections'][number];

/** The public collections of everyone, page by page. */
export interface CollectionPages extends MorePages {
  /** The ones that have arrived, the last one created first. */
  readonly collections: readonly SharedCollection[];
}

export function useCollectionPages(
  dependencies: Dependencies,
  /** Whether whoever comes back to the page comes back to this list. */
  returning: boolean,
): CollectionPages {
  const { recipes, status, onMore, onRetry } = usePages<SharedCollection, PageOf<SharedCollection>>(
    'public-collections',
    async (after) => {
      const page = await loadPublicCollections(dependencies, after);
      // A list of pages calls recipes what it has.
      return page && { recipes: page.collections, next: page.next };
    },
    returning,
  );
  return { collections: recipes, status, onMore, onRetry };
}
