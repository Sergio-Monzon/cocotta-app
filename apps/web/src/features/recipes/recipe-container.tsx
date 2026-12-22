import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { clearSavedRecipe, handOverDeletedRecipe, peekSavedRecipe } from './recipe-handover';
import { RECIPES_PATH } from './recipe-routes';
import { RecipeNoticeView, RecipeView } from './recipe-view';
import { deleteRecipe, loadRecipe, type RecipeErrorId, type RecipeOutcome } from './recipes';
import { forgetUnsaved } from './unsaved-recipes';

interface RecipeContainerProps {
  /** The id of the recipe, from the address. */
  id: string;
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
  /** The account signed in, whose unsaved recipes stay in this browser (D-FORMRECOVERY). */
  accountId: () => string | undefined;
}

interface Deletion {
  readonly step: 'idle' | 'confirming' | 'deleting';
  readonly errorId?: RecipeErrorId | undefined;
}

/**
 * The page of a recipe at `/recipes/:id`, behind `RequireSession`. Once the recipe is deleted it goes
 * to «Mis recetas», in its place in the history, so that «Atrás» never comes back to a recipe that is
 * no longer there.
 */
export function RecipeContainer({ id, client, reportError, accountId }: RecipeContainerProps) {
  const [, navigate] = useLocation();
  const [load, setLoad] = useState<RecipeOutcome | { readonly kind: 'loading' }>({
    kind: 'loading',
  });
  const [attempt, setAttempt] = useState(0);
  const [deletion, setDeletion] = useState<Deletion>({ step: 'idle' });
  // A ref, and not the state, so that two presses before React renders again delete once.
  const deleting = useRef(false);
  const onScreen = useOnScreen();
  const [saved] = useState(peekSavedRecipe);
  // One render after the recipe, so that its live region is there before the message goes in.
  const [justSaved, setJustSaved] = useState(false);
  useEffect(() => {
    clearSavedRecipe();
  }, []);
  useEffect(() => {
    if (load.kind === 'loaded') setJustSaved(saved);
  }, [load.kind, saved]);

  useEffect(() => {
    let current = true;
    void loadRecipe({ client, reportError }, id).then((outcome) => {
      if (current) setLoad(outcome);
    });
    return () => {
      current = false;
    };
  }, [client, reportError, id, attempt]);

  async function remove(title: string) {
    if (deleting.current) return;
    deleting.current = true;
    setDeletion({ step: 'deleting' });
    const errorId = await deleteRecipe({ client }, id);
    deleting.current = false;
    // What the person left halfway in it goes too: they do not want the recipe.
    if (errorId === undefined) forgetUnsaved(accountId(), id);
    if (!onScreen.current) return;
    if (errorId !== undefined) {
      setDeletion({ step: 'idle', errorId });
      return;
    }
    handOverDeletedRecipe(title);
    navigate(RECIPES_PATH, { replace: true });
  }

  if (load.kind !== 'loaded') {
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
  const { recipe } = load;
  return (
    <RecipeView
      recipe={recipe}
      justSaved={justSaved}
      confirming={deletion.step === 'confirming'}
      deleting={deletion.step === 'deleting'}
      errorId={deletion.errorId}
      onAskDelete={() => {
        setDeletion({ step: 'confirming' });
      }}
      onKeep={() => {
        setDeletion({ step: 'idle' });
      }}
      onDelete={() => {
        void remove(recipe.title);
      }}
    />
  );
}
