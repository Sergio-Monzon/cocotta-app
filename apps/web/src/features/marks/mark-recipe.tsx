import { useEffect, useRef, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { MarkView } from './mark-view';
import { loadTodaysMark, markRecipe, type MarkErrorId } from './marks';

interface MarkRecipeProps {
  recipeId: string;
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/** Marking a recipe as cooked, for whoever is signed in, at the end of its page (S6 of M5). */
export function MarkRecipe({ recipeId, client, reportError }: MarkRecipeProps) {
  const [mark, setMark] = useState<'unknown' | 'unmarked' | 'marked' | 'just-marked'>('unknown');
  const [errorId, setErrorId] = useState<MarkErrorId>();
  // A ref, and not the state, so that two presses before React renders again mark it once.
  const busy = useRef(false);
  const onScreen = useOnScreen();

  useEffect(() => {
    let left = false;
    void loadTodaysMark({ client, reportError }, recipeId).then((today) => {
      // Without an answer it is offered, and the API decides.
      if (!left) setMark(typeof today?.day === 'string' ? 'marked' : 'unmarked');
    });
    return () => {
      left = true;
    };
  }, [client, reportError, recipeId]);

  async function send() {
    if (busy.current) return;
    busy.current = true;
    setErrorId(undefined);
    const outcome = await markRecipe({ client, reportError }, recipeId);
    busy.current = false;
    if (!onScreen.current) return;
    if (outcome.kind === 'failed') setErrorId(outcome.errorId);
    else setMark('just-marked');
  }

  return (
    <MarkView
      mark={mark}
      errorId={errorId}
      onMark={() => {
        void send();
      }}
    />
  );
}
