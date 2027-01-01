import { useLayoutEffect } from 'react';
import { useIntl } from 'react-intl';
import { Redirect, useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSession, useSessionActions } from '../../shared/session/session-provider';
import { ArrivalHeard } from '../../shared/ui/screen/arrival-heard';
import type { AccessibilitySheetOpener } from '../accessibility-settings/accessibility-sheet-opener';
import { useRecipeMark } from '../marks/use-recipe-mark';
import { RecipeUnavailableView } from '../recipes/public-recipe-view';
import { recipeHref } from '../recipes/recipe-routes';
import { RecipeNoticeView } from '../recipes/recipe-view';
import { signInHref } from '../sign-in/return-path';
import { CookDoneView } from './cook-done-view';
import { CookEndView, endNote } from './cook-end-view';
import { CookHeader } from './cook-header';
import {
  behindTheEnd,
  cookDoneHref,
  cookHref,
  doneState,
  hasBegun,
  openedFromRecipe,
  stepFrom,
  stepState,
} from './cook-routes';
import { CookStepView } from './cook-step-view';
import styles from './cook.module.css';
import { useCookPhoto } from './use-cook-photo';
import { useCookRecipe } from './use-cook-recipe';
import { useScreenOn } from './use-screen-on';

interface CookPageProps {
  /** The id of the recipe, from the address. */
  id: string;
  /** Whether the address is the one of the end. */
  ended: boolean;
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
  /** What opens the one accessibility sheet of the page, for «Aa». */
  accessibilitySheet: AccessibilitySheetOpener;
}

/**
 * «Cocinar ahora» at `/recipes/:id/cook` (S3 and S8 of M5), for whoever can see the recipe, with a
 * session or without it. Until the page knows the session it shows nothing, as `RecipePage`, and another
 * recipe or another person starts from nothing.
 */
export function CookPage(props: CookPageProps) {
  const { status } = useSession();
  const account = useSessionActions().accountId() ?? null;
  if (status === 'unknown') return null;
  return (
    <Cook
      key={`${props.id} ${account ?? ''}`}
      {...props}
      signedOut={status === 'signed-out'}
      account={account}
    />
  );
}

/**
 * The step on screen is in the entry of the history, so it stays when the page loads again, and all of
 * them are one entry: «Atrás» of the phone leaves to the recipe. The end is an entry of its own, from
 * which it comes back to the last step.
 */
function Cook({
  id,
  ended,
  client,
  reportError,
  accessibilitySheet,
  signedOut,
  account,
}: CookPageProps & { signedOut: boolean; account: string | null }) {
  const intl = useIntl();
  const [, navigate] = useLocation();
  const state = useHistoryState<unknown>();
  const begun = hasBegun(state);
  const { load, retry } = useCookRecipe({ id, client, reportError, signedOut, account, begun });
  const cooking = load.kind === 'loaded' && load.recipe.steps.length > 0;
  useScreenOn(cooking);
  // From the first step, so that the end already knows whether it is marked.
  const { allows, ...marking } = useRecipeMark({
    recipeId: id,
    client,
    reportError,
    asks: cooking && !signedOut,
    part: ended ? 'end' : 'steps',
  });
  const { photo, onPhotoBroken } = useCookPhoto({
    id,
    client,
    reportError,
    load,
    asks: cooking && ended && !signedOut,
  });

  // From here on, a page that loads again goes on cooking, also on the first step. Before the paint: a quick
  // «Siguiente» would come before a later effect, which would take the person back.
  useLayoutEffect(() => {
    if (cooking && !ended && !begun) {
      navigate(cookHref(id), { replace: true, state: stepState(state, 0) });
    }
  }, [cooking, ended, begun, id, navigate, state]);

  function leave() {
    if (openedFromRecipe(state)) window.history.back();
    else navigate(recipeHref(id), { replace: true });
  }

  if (load.kind !== 'loaded') {
    return (
      <div className={styles.waiting}>
        <CookHeader onLeave={leave} onAccessibility={accessibilitySheet.open} />
        {load.kind === 'missing' ? (
          <RecipeUnavailableView signInFor={signedOut ? cookHref(id) : undefined} />
        ) : (
          <RecipeNoticeView status={load.kind} onRetry={retry} />
        )}
        <ArrivalHeard arrived={load.kind === 'missing'} />
      </div>
    );
  }

  const { title, steps } = load.recipe;
  if (steps.length === 0) return <Redirect to={recipeHref(id)} replace />;

  if (ended) {
    const behind = behindTheEnd(state);
    const toRecipe = () => {
      if (!allows()) return;
      if (behind.recipe) window.history.go(-2);
      else navigate(recipeHref(id), { replace: true });
    };
    return (
      <>
        {marking.mark === 'celebrated' ? (
          <CookDoneView
            title={title}
            photo={photo}
            onPhotoBroken={onPhotoBroken}
            sending={marking.sending}
            errorId={marking.errorId}
            errorTimes={marking.errorTimes}
            onRetry={marking.onRetry}
            onCloseError={marking.onCloseError}
            onWithdraw={marking.onWithdraw}
            onLeave={toRecipe}
          />
        ) : (
          <CookEndView
            title={title}
            mark={marking.mark}
            sending={marking.sending}
            errorId={marking.errorId}
            errorTimes={marking.errorTimes}
            onRetry={marking.onRetry}
            onCloseError={marking.onCloseError}
            signInHref={signedOut ? signInHref(cookDoneHref(id)) : undefined}
            onMark={marking.onMark}
            onBack={() => {
              if (behind.steps) window.history.back();
              else {
                navigate(cookHref(id), {
                  replace: true,
                  state: stepState(undefined, steps.length - 1),
                });
              }
            }}
            onLeave={toRecipe}
          />
        )}
        <ArrivalHeard
          key="end"
          arrived={signedOut || marking.mark !== 'unknown'}
          says={intl.formatMessage(
            { id: 'cocinar.fin.a11y' },
            { titulo: title, estado: endNote(marking.mark, signedOut) },
          )}
        />
      </>
    );
  }

  const step = stepFrom(state, steps.length);
  const goTo = (next: number) => {
    navigate(cookHref(id), { replace: true, state: stepState(state, next) });
  };
  return (
    <>
      <CookStepView
        title={title}
        steps={steps}
        step={step}
        onStep={goTo}
        onEnd={() => {
          navigate(cookDoneHref(id), { state: doneState(state) });
        }}
        onLeave={leave}
        onAccessibility={accessibilitySheet.open}
      />
      <ArrivalHeard
        key="steps"
        arrived
        says={intl.formatMessage(
          { id: 'cocinar.paso.a11y' },
          { paso: step + 1, total: steps.length, texto: steps[step] },
        )}
      />
    </>
  );
}
