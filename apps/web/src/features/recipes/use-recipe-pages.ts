import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { listPlace } from './list-place';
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

/** What to ask for next. */
interface Wanted {
  readonly after?: string | undefined;
  /** How many recipes to bring at least, page after page, for whoever comes back to the list. */
  readonly count: number;
}

/**
 * The public recipes that `alias` and `maxMinutes` choose, which must not change while it is on screen.
 * Whoever comes back from one of them gets as many as the list had.
 */
export function useRecipePages({ client, reportError, alias, maxMinutes }: Options): RecipePages {
  const [recipes, setRecipes] = useState<readonly PublicRecipeSummary[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [status, setStatus] = useState<RecipePages['status']>('loading');
  // A new object asks for its page, also when it is the same one again.
  const [wanted, setWanted] = useState<Wanted>(() => ({ count: listPlace()?.shown ?? 0 }));

  useEffect(() => {
    let current = true;
    const load = async () => {
      const arrived: PublicRecipeSummary[] = [];
      let after = wanted.after;
      let failed: boolean;
      do {
        const list = await loadPublicRecipes({ client, reportError }, { after, alias, maxMinutes });
        if (!current) return;
        failed = list === undefined;
        if (list === undefined) break;
        arrived.push(...list.recipes);
        after = list.next ?? undefined;
      } while (after !== undefined && arrived.length < wanted.count);
      // What arrived before a failure stays, and `next` is the page that failed.
      setStatus(failed ? 'failed' : 'ready');
      setRecipes((shown) => [...shown, ...arrived]);
      setNext(after ?? null);
    };
    void load();
    return () => {
      current = false;
    };
  }, [client, reportError, alias, maxMinutes, wanted]);

  const ask = (count: number) => {
    setStatus('loading');
    setWanted({ after: next ?? undefined, count });
  };
  return {
    recipes,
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
