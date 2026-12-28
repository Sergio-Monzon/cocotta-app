import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { RecipeEditor } from './recipe-editor';
import type { RecipeStep } from './recipe-routes';
import { RecipeNoticeView } from './recipe-view';
import { loadRecipe, type RecipeOutcome } from './recipes';
import { detachUnsaved } from './unsaved-recipes';

interface Props {
  /** The screen that the address asks for: the form, or the review before it is public. */
  step: RecipeStep;
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
  /** The account signed in, whose unsaved recipes stay in this browser (D-FORMRECOVERY). */
  accountId: () => string | undefined;
}

/** «Nueva receta» at `/recipes/new` and its review, behind `RequireSession`. */
export function NewRecipeContainer(props: Props) {
  return <RecipeEditor {...props} />;
}

/**
 * «Editar la receta» at `/recipes/:id/edit` and its review, behind `RequireSession`: it asks for the
 * recipe first.
 */
export function EditRecipeContainer({ id, ...props }: Props & { id: string }) {
  const { client, reportError, accountId } = props;
  const [load, setLoad] = useState<RecipeOutcome | { readonly kind: 'loading' }>({
    kind: 'loading',
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    void loadRecipe({ client, reportError }, id).then((outcome) => {
      if (!current) return;
      if (outcome.kind === 'missing') detachUnsaved(accountId(), id);
      setLoad(outcome);
    });
    return () => {
      current = false;
    };
  }, [client, reportError, accountId, id, attempt]);

  if (load.kind === 'loaded') {
    return (
      <RecipeEditor
        recipe={load.recipe}
        {...props}
        onMissing={() => {
          detachUnsaved(accountId(), id);
          setLoad({ kind: 'missing' });
        }}
      />
    );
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
