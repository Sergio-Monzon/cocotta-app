import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { askRecipe, type CookLoad } from './use-cook-recipe';

interface Options {
  readonly id: string;
  readonly client: ApiClient;
  readonly reportError?: ReportHandledError | undefined;
  readonly load: CookLoad;
  /** Whether the screen that shows it is near. Until then, it asks for nothing. */
  readonly asks: boolean;
}

/**
 * The photo of the recipe for its celebration: `null` without one, and `undefined` until it is known. Its
 * link lasts an hour at most (ADR-0016), and cooking can take longer, so the recipe is asked for again,
 * once, when it does not load. The copy of the recipe does not have it either.
 */
export function useCookPhoto({ id, client, reportError, load, asks }: Options) {
  const [expired, setExpired] = useState(false);
  const [asked, setAsked] = useState<string | null>();
  const known =
    load.kind !== 'loaded' || load.recipe.photo === undefined
      ? undefined
      : (load.recipe.photo?.small ?? null);
  const photo = asked === undefined && !expired ? known : asked;
  const missing = asks && photo === undefined;
  useEffect(() => {
    if (!missing) return;
    let current = true;
    void askRecipe({ client, reportError }, id, false).then((outcome) => {
      if (current) setAsked((outcome.kind === 'loaded' && outcome.recipe.photo?.small) || null);
    });
    return () => {
      current = false;
    };
  }, [missing, client, reportError, id]);
  return {
    photo,
    onPhotoBroken: () => {
      if (asked === undefined) setExpired(true);
      else setAsked(null);
    },
  };
}
