import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { PublicRecipeView, RecipeUnavailableView } from './public-recipe-view';
import { recipeHref } from './recipe-routes';
import { RecipeNoticeView } from './recipe-view';
import { loadPublicRecipe, type PublicRecipeOutcome } from './recipes';

interface PublicRecipeContainerProps {
  /** The id of the recipe, from the address. */
  id: string;
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
  /** Whether nobody is signed in, who may be its author. */
  signedOut?: boolean;
}

/** A recipe that its author published, for whoever did not write it, with a session or without it. */
export function PublicRecipeContainer({
  id,
  client,
  reportError,
  signedOut = false,
}: PublicRecipeContainerProps) {
  const [load, setLoad] = useState<PublicRecipeOutcome | { readonly kind: 'loading' }>({
    kind: 'loading',
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    void loadPublicRecipe({ client, reportError }, id).then((outcome) => {
      if (current) setLoad(outcome);
    });
    return () => {
      current = false;
    };
  }, [client, reportError, id, attempt]);

  if (load.kind === 'loaded') return <PublicRecipeView recipe={load.recipe} />;
  if (load.kind === 'missing') {
    return <RecipeUnavailableView signInFor={signedOut ? recipeHref(id) : undefined} />;
  }
  return (
    <RecipeNoticeView
      status={load.kind}
      onRetry={() => {
        setLoad({ kind: 'loading' });
        setAttempt((count) => count + 1);
      }}
    />
  );
}
