import { useEffect, useState } from 'react';

import { listPlace } from './list-place';

/** A page of a list, as the API answers it. */
export interface PageOf<Item> {
  readonly recipes: readonly Item[];
  /** Where the next page starts, or null if there are no more. */
  readonly next: string | null;
}

/** What it takes to bring more of a list. */
export interface MorePages {
  /** What the last page that was asked for is doing. */
  readonly status: 'loading' | 'failed' | 'ready';
  /** Asks for the next page. Absent when there are no more. */
  readonly onMore?: (() => void) | undefined;
  /** Asks again for the page that failed. */
  readonly onRetry: () => void;
}

/** A list of recipes that comes page by page. */
export interface Pages<Item, Page> extends MorePages {
  /** The ones that have arrived, in the order of the API. */
  readonly recipes: readonly Item[];
  /** What came with them in the first page, and in the last one that arrived. */
  readonly first: Page | undefined;
  readonly last: Page | undefined;
}

/** What to ask for next. */
interface Wanted {
  readonly after?: string | undefined;
  /** How many recipes to bring at least, page after page, for whoever comes back to the list. */
  readonly count: number;
}

const NOTHING = { recipes: [], first: undefined, last: undefined } as const;

/**
 * The list that `key` names, whose pages `load` brings, or nothing if one failed. With another key, the
 * list starts again, and the recipes of the one before go away at once: they may be the ones that the
 * person has just left out. Whoever comes back from one of them gets as many as the list had, unless
 * `returning` says that they come back to another list of the page.
 */
export function usePages<Item, Page extends PageOf<Item>>(
  key: string,
  load: (after: string | undefined) => Promise<Page | undefined>,
  returning = true,
): Pages<Item, Page> {
  const [{ recipes, first, last }, setList] =
    useState<Pick<Pages<Item, Page>, 'recipes' | 'first' | 'last'>>(NOTHING);
  const [status, setStatus] = useState<MorePages['status']>('loading');
  // A new object asks for its page, also when it is the same one again.
  const [wanted, setWanted] = useState<Wanted>(() => ({
    count: returning ? (listPlace()?.shown ?? 0) : 0,
  }));
  const [asked, setAsked] = useState({ key, load });
  // React allows these updates while it renders: it renders again before anything reaches the page.
  if (asked.key !== key) {
    setAsked({ key, load });
    setList(NOTHING);
    setStatus('loading');
    setWanted({ count: 0 });
  }

  useEffect(() => {
    let current = true;
    const bring = async () => {
      const arrived: Page[] = [];
      let { after } = wanted;
      let failed: boolean;
      let count = 0;
      do {
        const page = await asked.load(after);
        if (!current) return;
        failed = page === undefined;
        if (page === undefined) break;
        arrived.push(page);
        count += page.recipes.length;
        after = page.next ?? undefined;
      } while (after !== undefined && count < wanted.count);
      // What arrived before a failure stays, and the next page is the one that failed.
      setStatus(failed ? 'failed' : 'ready');
      setList((shown) => ({
        recipes: [...shown.recipes, ...arrived.flatMap((page) => page.recipes)],
        first: shown.first ?? arrived[0],
        last: arrived.at(-1) ?? shown.last,
      }));
    };
    void bring();
    return () => {
      current = false;
    };
  }, [asked, wanted]);

  const next = last?.next ?? undefined;
  const ask = (count: number) => {
    setStatus('loading');
    setWanted({ after: next, count });
  };
  return {
    recipes,
    first,
    last,
    status,
    onMore:
      next === undefined || status === 'failed'
        ? undefined
        : () => {
            ask(0);
          },
    onRetry: () => {
      ask(wanted.count - recipes.length);
    },
  };
}
