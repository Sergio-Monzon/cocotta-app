import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { MyRecipesView } from './my-recipes-view';
import { clearDeletedRecipe, peekDeletedRecipe } from './recipe-handover';
import { loadRecipes, type RecipeSummary } from './recipes';

interface MyRecipesContainerProps {
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/**
 * «Mis recetas» at `/recipes`, behind `RequireSession`. It asks for the list each time that it opens,
 * so that it is the one of now, and says once that a recipe was deleted, when its page comes here.
 */
export function MyRecipesContainer({ client, reportError }: MyRecipesContainerProps) {
  const [load, setLoad] = useState<readonly RecipeSummary[] | 'loading' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [deleted] = useState(peekDeletedRecipe);
  // One render after the screen, so that its live region is there before the message goes in.
  const [deletedTitle, setDeletedTitle] = useState<string>();

  useEffect(() => {
    clearDeletedRecipe();
    setDeletedTitle(deleted);
  }, [deleted]);

  useEffect(() => {
    let current = true;
    void loadRecipes({ client, reportError }).then((recipes) => {
      if (current) setLoad(recipes ?? 'failed');
    });
    return () => {
      current = false;
    };
  }, [client, reportError, attempt]);

  return (
    <MyRecipesView
      recipes={typeof load === 'string' ? undefined : load}
      failed={load === 'failed'}
      deletedTitle={deletedTitle}
      onRetry={() => {
        setLoad('loading');
        setAttempt((count) => count + 1);
      }}
    />
  );
}
