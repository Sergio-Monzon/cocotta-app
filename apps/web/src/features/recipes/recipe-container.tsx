import type { RecipeResponse } from '@cocotta/contracts';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { SaveInCollection } from '../collections/save-in-collection';
import { MarkRecipe } from '../marks/mark-recipe';
import {
  clearRecipeNotice,
  handOverDeletedRecipe,
  onRecipeChange,
  peekRecipeNotice,
  type RecipeNotice,
} from './recipe-handover';
import { PublicRecipeContainer } from './public-recipe-container';
import { recipeHref, RECIPES_PATH } from './recipe-routes';
import {
  RecipeNoticeView,
  RecipeView,
  type RecipeAction,
  type RecipeOutcomeText,
} from './recipe-view';
import { deleteRecipe, loadRecipe, unpublishRecipe, type RecipeOutcome } from './recipes';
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

/** What the person asked for with a button, and how far it is. */
interface Asked {
  readonly confirming?: RecipeAction;
  readonly working?: RecipeAction;
  readonly outcome?: RecipeOutcomeText;
}

/**
 * The page of a recipe for whoever is signed in (`RecipePage`): their own, or the public one of someone
 * else. Once the recipe is deleted it goes
 * to «Mis recetas», in its place in the history, so that «Atrás» never comes back to a recipe that is
 * no longer there. Made private, it stays, and says so (D-PUBLISHFLOW).
 */
export function RecipeContainer({ id, client, reportError, accountId }: RecipeContainerProps) {
  const [, navigate] = useLocation();
  const [load, setLoad] = useState<RecipeOutcome | { readonly kind: 'loading' }>({
    kind: 'loading',
  });
  const [attempt, setAttempt] = useState(0);
  const [asked, setAsked] = useState<Asked>({});
  // A ref, and not the state, so that two presses before React renders again do it once.
  const busy = useRef(false);
  const onScreen = useOnScreen();
  const [arrived] = useState(peekRecipeNotice);
  // One render after the recipe, so that its live region is there before the message goes in.
  const [notice, setNotice] = useState<RecipeNotice | 'unpublished'>();
  useEffect(() => {
    clearRecipeNotice();
  }, []);
  const loaded = load.kind === 'loaded';
  useEffect(() => {
    if (loaded) setNotice(arrived);
  }, [loaded, arrived]);

  useEffect(() => {
    let current = true;
    void loadRecipe({ client, reportError }, id).then((outcome) => {
      if (current) setLoad(outcome);
    });
    return () => {
      current = false;
    };
  }, [client, reportError, id, attempt]);

  // The review can end what it was asked for after the person came here.
  useEffect(
    () =>
      onRecipeChange(() => {
        setAttempt((count) => count + 1);
      }),
    [],
  );

  async function remove(title: string) {
    if (busy.current) return;
    busy.current = true;
    setAsked({ working: 'delete' });
    const errorId = await deleteRecipe({ client }, id);
    busy.current = false;
    // What the person left halfway in it goes too: they do not want the recipe.
    if (errorId === undefined) forgetUnsaved(accountId(), id);
    if (!onScreen.current) return;
    if (errorId !== undefined) {
      setAsked({ outcome: { tone: 'error', textId: errorId } });
      return;
    }
    handOverDeletedRecipe(title);
    navigate(RECIPES_PATH, { replace: true });
  }

  async function hide(recipe: RecipeResponse) {
    if (busy.current) return;
    busy.current = true;
    setAsked({ working: 'unpublish' });
    const outcome = await unpublishRecipe({ client }, id);
    busy.current = false;
    if (!onScreen.current) return;
    if (outcome === 'failed') {
      setAsked({ outcome: { tone: 'error', textId: 'receta.despublicar.error' } });
      return;
    }
    setAsked({});
    if (outcome === 'missing') {
      setLoad({ kind: 'missing' });
      return;
    }
    setLoad({ kind: 'loaded', recipe: { ...recipe, published: false } });
    setNotice('unpublished');
  }

  async function copyLink() {
    // So that the same message is said again.
    setAsked({});
    try {
      await navigator.clipboard.writeText(new URL(recipeHref(id), window.location.origin).href);
      setAsked({ outcome: { tone: 'success', textId: 'receta.copiar.hecho' } });
    } catch {
      setAsked({ outcome: { tone: 'error', textId: 'receta.copiar.error' } });
    }
  }

  // Someone else's, if it is public. Otherwise the page says that it is not there (r2 of M4).
  if (load.kind === 'missing') {
    return <PublicRecipeContainer id={id} client={client} reportError={reportError} />;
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
      collections={
        <SaveInCollection
          recipeId={id}
          ownPrivate={!recipe.published}
          client={client}
          reportError={reportError}
        />
      }
      mark={
        <MarkRecipe recipeId={id} title={recipe.title} client={client} reportError={reportError} />
      }
      notice={notice}
      {...asked}
      onAsk={(action) => {
        setAsked({ confirming: action });
      }}
      onKeep={() => {
        setAsked({});
      }}
      onDelete={() => {
        void remove(recipe.title);
      }}
      onUnpublish={() => {
        void hide(recipe);
      }}
      onCopyLink={() => {
        void copyLink();
      }}
    />
  );
}
