import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { loadPublicRecipe, loadRecipe } from '../recipes/recipes';
import { copyOf, forgetCopy, keepCopy } from './cook-copy';

/** What «Cocinar ahora» needs of a recipe, one's own or a public one. */
export interface CookRecipe {
  readonly title: string;
  readonly steps: readonly string[];
  /** Absent in the copy of the tab: its links expire (ADR-0016). `null` without one. */
  readonly photo?: { readonly small: string } | null;
}

export type CookLoad =
  | { readonly kind: 'loading' | 'failed' | 'missing' }
  | { readonly kind: 'loaded'; readonly recipe: CookRecipe };

interface Options {
  readonly id: string;
  readonly client: ApiClient;
  readonly reportError?: ReportHandledError | undefined;
  readonly signedOut: boolean;
  /** Who is here, or `null` without a session. */
  readonly account: string | null;
  /** Whether they were already cooking, as when the page loads again: then, the copy of it is what counts. */
  readonly begun: boolean;
}

/** The recipe with that id for whoever is here: their own or, if they have no such recipe, the public one. */
export async function askRecipe(
  dependencies: Pick<Options, 'client' | 'reportError'>,
  id: string,
  signedOut: boolean,
): Promise<CookLoad> {
  if (!signedOut) {
    const own = await loadRecipe(dependencies, id);
    if (own.kind !== 'missing') return own;
  }
  return loadPublicRecipe(dependencies, id);
}

/**
 * The recipe that somebody is cooking. Its copy stays in the tab until this screen goes away, and is not
 * asked for again (ADR-0020 § 4).
 */
export function useCookRecipe({ id, client, reportError, signedOut, account, begun }: Options) {
  const [copy] = useState(() => (begun ? copyOf(id, account) : undefined));
  const [load, setLoad] = useState<CookLoad>(
    copy === undefined ? { kind: 'loading' } : { kind: 'loaded', recipe: copy },
  );
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (copy !== undefined) return;
    let current = true;
    void askRecipe({ client, reportError }, id, signedOut).then((outcome) => {
      if (current) setLoad(outcome);
    });
    return () => {
      current = false;
    };
  }, [client, reportError, id, signedOut, attempt, copy]);
  useEffect(() => {
    if (load.kind !== 'loaded' || load.recipe.steps.length === 0) return;
    const { title, steps } = load.recipe;
    keepCopy({ id, account, title, steps: [...steps] });
    return forgetCopy;
  }, [load, id, account]);
  return {
    load,
    retry: () => {
      setLoad({ kind: 'loading' });
      setAttempt((count) => count + 1);
    },
  };
}
