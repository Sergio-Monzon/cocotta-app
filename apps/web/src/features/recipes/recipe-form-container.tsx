import type { RecipeResponse } from '@cocotta/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';

import type { ApiClient } from '../../shared/api/client';
import type { MessageId } from '../../shared/i18n/message-ids';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { checkDraft, draftOf, emptyDraft, type DraftErrors } from './recipe-draft';
import { RecipeFormView } from './recipe-form-view';
import { handOverSavedRecipe } from './recipe-handover';
import { openedFromRecipes, recipeHref, RECIPES_PATH } from './recipe-routes';
import { RecipeNoticeView } from './recipe-view';
import { loadRecipe, saveRecipe, searchIngredients, type RecipeOutcome } from './recipes';

interface Props {
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/** «Nueva receta» at `/recipes/new`, behind `RequireSession`. */
export function NewRecipeContainer(props: Props) {
  return <RecipeForm {...props} />;
}

/** «Editar la receta» at `/recipes/:id/edit`, behind `RequireSession`: it asks for the recipe first. */
export function EditRecipeContainer({ id, client, reportError }: Props & { id: string }) {
  const [load, setLoad] = useState<RecipeOutcome | { readonly kind: 'loading' }>({
    kind: 'loading',
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    void loadRecipe({ client, reportError }, id).then((outcome) => {
      if (current) setLoad(outcome);
    });
    return () => {
      current = false;
    };
  }, [client, reportError, id, attempt]);

  if (load.kind === 'loaded') {
    return (
      <RecipeForm
        recipe={load.recipe}
        client={client}
        reportError={reportError}
        onMissing={() => {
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

interface RecipeFormProps extends Props {
  /** The recipe to change; without one, the form writes a new one. */
  recipe?: RecipeResponse;
  /** The recipe is no longer there when it is saved. */
  onMissing?: () => void;
}

/**
 * The form and what it saves. Nothing is said to be wrong until the person tries to save it; from then
 * on, each error goes as soon as it is put right. Once saved, the page of the recipe takes its place:
 * the one before it in the history, if it was opened from there, so that «Atrás» never comes back to a
 * form that is done (ADR-0012).
 */
function RecipeForm({ recipe, client, reportError, onMissing }: RecipeFormProps) {
  const [, navigate] = useLocation();
  const fromRecipes = openedFromRecipes(useHistoryState<unknown>());
  const [draft, setDraft] = useState(() => (recipe === undefined ? emptyDraft() : draftOf(recipe)));
  const [refusals, setRefusals] = useState(0);
  const [saving, setSaving] = useState(false);
  const [failureId, setFailureId] = useState<MessageId>();
  // A ref, and not the state, so that two presses before React renders again save once.
  const busy = useRef(false);
  const onScreen = useOnScreen();
  const search = useCallback(
    (text: string) => searchIngredients({ client, reportError }, text),
    [client, reportError],
  );

  const checked = checkDraft(draft);
  const errors: DraftErrors = refusals === 0 || checked.ok ? {} : checked.errors;

  async function save() {
    if (busy.current) return;
    setFailureId(undefined);
    if (!checked.ok) {
      setRefusals((count) => count + 1);
      return;
    }
    busy.current = true;
    setSaving(true);
    const outcome = await saveRecipe({ client, reportError }, recipe?.id, checked.request);
    busy.current = false;
    if (!onScreen.current) return;
    setSaving(false);
    if (outcome.kind === 'failed') setFailureId(outcome.errorId);
    else if (outcome.kind === 'missing') onMissing?.();
    else {
      handOverSavedRecipe();
      if (recipe !== undefined && fromRecipes) window.history.back();
      else navigate(recipeHref(outcome.recipe.id), { replace: true });
    }
  }

  return (
    <RecipeFormView
      editing={recipe !== undefined}
      draft={draft}
      onChange={setDraft}
      errors={errors}
      refusals={refusals}
      saving={saving}
      failureId={failureId}
      search={search}
      onSave={() => {
        void save();
      }}
      onCancel={() => {
        if (fromRecipes) window.history.back();
        else
          navigate(recipe === undefined ? RECIPES_PATH : recipeHref(recipe.id), { replace: true });
      }}
    />
  );
}
