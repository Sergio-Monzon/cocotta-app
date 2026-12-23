import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { loadPublicRecipes, type PublicRecipeSummary } from './recipes';

/** A list of public recipes that comes page by page, as a screen shows it. */
export interface RecipePages {
  /** The ones that have arrived, the last one published first. */
  readonly recipes: readonly PublicRecipeSummary[];
  /** What the last page that was asked for is doing. */
  readonly status: 'loading' | 'failed' | 'ready';
  /** Asks for the next page. Absent when there are no more. */
  readonly onMore?: (() => void) | undefined;
  /** Asks again for the page that failed. */
  readonly onRetry: () => void;
}

interface Options {
  readonly client: ApiClient;
  readonly reportError?: ReportHandledError | undefined;
  /** Only those of this alias. */
  readonly alias?: string | undefined;
  /** Only those ready in these minutes or fewer. */
  readonly maxMinutes?: number | undefined;
}

/** The public recipes that `alias` and `maxMinutes` choose, which must not change while it is on screen. */
export function useRecipePages({ client, reportError, alias, maxMinutes }: Options): RecipePages {
  const [recipes, setRecipes] = useState<readonly PublicRecipeSummary[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [status, setStatus] = useState<RecipePages['status']>('loading');
  // A new object asks for its page, also when it is the same one again.
  const [page, setPage] = useState<{ readonly after?: string }>({});

  useEffect(() => {
    let current = true;
    void loadPublicRecipes({ client, reportError }, { ...page, alias, maxMinutes }).then((list) => {
      if (!current) return;
      setStatus(list === undefined ? 'failed' : 'ready');
      if (list === undefined) return;
      setRecipes((shown) => [...shown, ...list.recipes]);
      setNext(list.next);
    });
    return () => {
      current = false;
    };
  }, [client, reportError, alias, maxMinutes, page]);

  const ask = (after?: string) => {
    setStatus('loading');
    setPage(after === undefined ? { ...page } : { after });
  };
  return {
    recipes,
    status,
    onMore:
      next === null || status === 'failed'
        ? undefined
        : () => {
            ask(next);
          },
    onRetry: () => {
      ask();
    },
  };
}
