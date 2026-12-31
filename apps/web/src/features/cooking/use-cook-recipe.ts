import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { loadPublicRecipe, loadRecipe } from '../recipes/recipes';

/** What «Cocinar ahora» needs of a recipe, one's own or a public one. */
export interface CookRecipe {
  readonly title: string;
  readonly steps: readonly string[];
}

export type CookLoad =
  | { readonly kind: 'loading' | 'failed' | 'missing' }
  | { readonly kind: 'loaded'; readonly recipe: CookRecipe };

interface Options {
  readonly id: string;
  readonly client: ApiClient;
  readonly reportError?: ReportHandledError | undefined;
  readonly signedOut: boolean;
}

/** The recipe with that id for whoever is here: their own or, if they have no such recipe, the public one. */
export function useCookRecipe({ id, client, reportError, signedOut }: Options) {
  const [load, setLoad] = useState<CookLoad>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    async function ask(): Promise<CookLoad> {
      if (!signedOut) {
        const own = await loadRecipe({ client, reportError }, id);
        if (own.kind !== 'missing') return own;
      }
      return loadPublicRecipe({ client, reportError }, id);
    }
    void ask().then((outcome) => {
      if (current) setLoad(outcome);
    });
    return () => {
      current = false;
    };
  }, [client, reportError, id, signedOut, attempt]);
  return {
    load,
    retry: () => {
      setLoad({ kind: 'loading' });
      setAttempt((count) => count + 1);
    },
  };
}
