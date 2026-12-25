import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { loadRecipes } from '../recipes/recipes';
import { useCollectionNotice } from './collection-handover';
import { loadCollections, type CollectionSummary } from './collections';
import { CookbookView, type CookbookWait } from './cookbook-view';

interface CookbookContainerProps {
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/**
 * «Tu recetario» at `/cookbook`, behind `RequireSession`: what the tab «Recetario» opens. It asks for
 * everything each time that it opens, and says once that a collection was deleted, when its form comes
 * here. How many recipes there are is only a detail, so the screen never waits for it.
 */
export function CookbookContainer({ client, reportError }: CookbookContainerProps) {
  const [load, setLoad] = useState<readonly CollectionSummary[] | CookbookWait>('loading');
  const [attempt, setAttempt] = useState(0);
  const [recipeCount, setRecipeCount] = useState<number>();
  const notice = useCollectionNotice(true);

  useEffect(() => {
    let current = true;
    void loadRecipes({ client, reportError }).then((recipes) => {
      if (current) setRecipeCount(recipes?.length);
    });
    return () => {
      current = false;
    };
  }, [client, reportError]);

  useEffect(() => {
    let current = true;
    void loadCollections({ client, reportError }).then((collections) => {
      if (current) setLoad(collections ?? 'failed');
    });
    return () => {
      current = false;
    };
  }, [client, reportError, attempt]);

  return (
    <CookbookView
      recipeCount={recipeCount}
      collections={load}
      deletedName={notice?.kind === 'deleted' ? notice.name : undefined}
      onRetry={() => {
        setLoad('retrying');
        setAttempt((count) => count + 1);
      }}
    />
  );
}
