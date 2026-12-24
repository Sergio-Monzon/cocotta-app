import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { listPlace } from './list-place';
import type { RecipeSearch } from './recipe-search';
import {
  loadPublicRecipes,
  searchPublicRecipes,
  type PublicRecipePage,
  type PublicRecipeSummary,
} from './recipes';

/** A list of public recipes that comes page by page, as a screen shows it. */
export interface RecipePages {
  /** The ones that have arrived, the last one published first. */
  readonly recipes: readonly PublicRecipeSummary[];
  /** How many there are in every page. Only of a search, once its first page arrives. */
  readonly total?: number | undefined;
  /** What the last page that was asked for is doing. */
  readonly status: 'loading' | 'failed' | 'ready';
  /** Asks for the next page. Absent when there are no more. */
  readonly onMore?: (() => void) | undefined;
  /** Asks again for the page that failed. */
  readonly onRetry: () => void;
}

/** Which recipes a list has: those that the parts that are there choose, or those of a search. */
interface Query {
  /** Only those of this alias. */
  readonly alias?: string | undefined;
  /** Only those ready in these minutes or fewer. */
  readonly maxMinutes?: number | undefined;
  readonly search?: RecipeSearch | undefined;
  /** Another number asks for the same recipes again from the start. */
  readonly attempt?: number | undefined;
}

interface Options extends Query {
  readonly client: ApiClient;
  readonly reportError?: ReportHandledError | undefined;
}

/** What to ask for next. */
interface Wanted {
  readonly after?: string | undefined;
  /** How many recipes to bring at least, page after page, for whoever comes back to the list. */
  readonly count: number;
}

const NOTHING = { recipes: [], next: null, total: undefined } as const;

/**
 * The public recipes that `query` chooses. With another one, the list starts again, and the recipes of
 * the one before go away at once: they may be the ones that the person has just left out. Whoever comes
 * back from one of them gets as many as the list had.
 */
export function useRecipePages({ client, reportError, ...query }: Options): RecipePages {
  const [{ recipes, next, total }, setList] = useState<{
    readonly recipes: readonly PublicRecipeSummary[];
    readonly next: string | null;
    readonly total: number | undefined;
  }>(NOTHING);
  const [status, setStatus] = useState<RecipePages['status']>('loading');
  // A new object asks for its page, also when it is the same one again.
  const [wanted, setWanted] = useState<Wanted>(() => ({ count: listPlace()?.shown ?? 0 }));
  const key = JSON.stringify(query);
  const [asked, setAsked] = useState({ key, query });
  // React allows these updates while it renders: it renders again before anything reaches the page.
  if (asked.key !== key) {
    setAsked({ key, query });
    setList(NOTHING);
    setStatus('loading');
    setWanted({ count: 0 });
  }

  useEffect(() => {
    let current = true;
    const { alias, maxMinutes, search } = asked.query;
    const pageAfter = (
      after: string | undefined,
    ): Promise<(PublicRecipePage & { readonly total?: number }) | undefined> =>
      search === undefined
        ? loadPublicRecipes({ client, reportError }, { after, alias, maxMinutes })
        : searchPublicRecipes(
            { client, reportError },
            { ...search, ...(after === undefined ? {} : { after }) },
          );
    const load = async () => {
      const arrived: PublicRecipeSummary[] = [];
      let after = wanted.after;
      let count: number | undefined;
      let failed: boolean;
      do {
        const page = await pageAfter(after);
        if (!current) return;
        failed = page === undefined;
        if (page === undefined) break;
        arrived.push(...page.recipes);
        after = page.next ?? undefined;
        count = page.total;
      } while (after !== undefined && arrived.length < wanted.count);
      // What arrived before a failure stays, and `next` is the page that failed.
      setStatus(failed ? 'failed' : 'ready');
      setList((shown) => ({
        recipes: [...shown.recipes, ...arrived],
        next: after ?? null,
        total: count ?? shown.total,
      }));
    };
    void load();
    return () => {
      current = false;
    };
  }, [client, reportError, asked, wanted]);

  const ask = (count: number) => {
    setStatus('loading');
    setWanted({ after: next ?? undefined, count });
  };
  return {
    recipes,
    total,
    status,
    onMore:
      next === null || status === 'failed'
        ? undefined
        : () => {
            ask(0);
          },
    onRetry: () => {
      ask(wanted.count - recipes.length);
    },
  };
}
