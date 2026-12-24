import type { MessageId } from '../../shared/i18n/message-ids';
import { EXPLORE_LATEST_PATH, EXPLORE_QUICK_PATH } from './recipe-routes';
import type { PublicRecipePage, PublicRecipeSummary } from './recipes';

/** The two lists of public recipes that the home page starts (D-HOMEBLOCKS). */
export type ExploreList = 'latest' | 'quick';

/** «Rápidas» are ready in these minutes or fewer (S4). */
export const QUICK_MINUTES = 30;

/** What each list is called, where the whole of it is and which recipes it has. */
export const EXPLORE_LISTS = {
  latest: {
    titleId: 'explorar.novedades',
    moreId: 'explorar.novedades.mas',
    href: EXPLORE_LATEST_PATH,
    maxMinutes: undefined,
  },
  quick: {
    titleId: 'explorar.rapidas',
    moreId: 'explorar.rapidas.mas',
    href: EXPLORE_QUICK_PATH,
    maxMinutes: QUICK_MINUTES,
  },
} as const satisfies Record<
  ExploreList,
  { titleId: MessageId; moreId: MessageId; href: string; maxMinutes: number | undefined }
>;

/** How many recipes a block of the home page shows. */
const BLOCK_SIZE = 4;

/** A block of the home page. */
export interface HomeBlock {
  readonly list: ExploreList;
  readonly recipes: readonly PublicRecipeSummary[];
  /** Whether its list has any other recipe. */
  readonly more: boolean;
}

/**
 * The blocks of the home page, in the order that starts with `first`. No recipe is in both: the second
 * one goes on with the next of its own, and is left out when it has none.
 */
export function homeBlocks(
  pages: Readonly<Record<ExploreList, PublicRecipePage>>,
  first: ExploreList,
): readonly HomeBlock[] {
  const shown = new Set<string>();
  return (first === 'quick' ? (['quick', 'latest'] as const) : (['latest', 'quick'] as const))
    .map((list) => {
      const { recipes, next } = pages[list];
      const own = recipes.filter(({ id }) => !shown.has(id)).slice(0, BLOCK_SIZE);
      for (const { id } of own) shown.add(id);
      return { list, recipes: own, more: next !== null || recipes.length > own.length };
    })
    .filter(({ recipes }) => recipes.length > 0);
}
