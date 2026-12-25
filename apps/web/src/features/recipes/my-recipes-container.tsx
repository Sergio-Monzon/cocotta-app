import type { RecipeListResponse } from '@cocotta/contracts';
import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { MyRecipesView } from './my-recipes-view';
import { clearDeletedRecipe, peekDeletedRecipe } from './recipe-handover';
import { loadRecipes, type RecipeSummary } from './recipes';
import { forgetUnsaved, unsavedRecipes } from './unsaved-recipes';
import { usePages } from './use-pages';

interface MyRecipesContainerProps {
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
  /** The account signed in, whose unsaved recipes stay in this browser (D-FORMRECOVERY). */
  accountId: () => string | undefined;
}

/**
 * «Mis recetas» at `/recipes`, behind `RequireSession`. It asks for the list each time that it opens,
 * so that it is the one of now, and says once that a recipe was deleted, when its page comes here.
 */
export function MyRecipesContainer({ client, reportError, accountId }: MyRecipesContainerProps) {
  const { recipes, first, ...more } = usePages<RecipeSummary, RecipeListResponse>('mine', (after) =>
    loadRecipes({ client, reportError }, after),
  );
  // One at a time: the last one that was written. The others come once this one is saved or goes.
  const [unsaved, setUnsaved] = useState(() => unsavedRecipes(accountId())[0]);
  const [deleted] = useState(peekDeletedRecipe);
  // One render after the screen, so that its live region is there before the message goes in.
  const [deletedTitle, setDeletedTitle] = useState<string>();

  useEffect(() => {
    clearDeletedRecipe();
    setDeletedTitle(deleted);
  }, [deleted]);

  return (
    <MyRecipesView
      recipes={first && recipes}
      more={more}
      deletedTitle={deletedTitle}
      unsaved={unsaved}
      onDiscard={() => {
        if (unsaved !== undefined) forgetUnsaved(accountId(), unsaved.key);
        setUnsaved(unsavedRecipes(accountId())[0]);
      }}
    />
  );
}
