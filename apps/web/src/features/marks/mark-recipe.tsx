import { useEffect, useRef, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { MarkView, type Mark } from './mark-view';
import { loadTodaysMark, markRecipe, type MarkErrorId } from './marks';

/** How long marking can take before the page says that it is at it. */
const LONG_MS = 400;

interface MarkRecipeProps {
  recipeId: string;
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/** Marking a recipe as cooked, for whoever is signed in, at the end of its page (S6 of M5). */
export function MarkRecipe({ recipeId, client, reportError }: MarkRecipeProps) {
  const [mark, setMark] = useState<Mark>('unknown');
  const [sending, setSending] = useState(false);
  const [errorId, setErrorId] = useState<MarkErrorId>();
  // Refs, and not the state, so that two presses before React renders again mark it once.
  const busy = useRef(false);
  /** How many times it was sent, so that an answer asked for before does not undo it. */
  const sent = useRef(0);
  const onScreen = useOnScreen();

  useEffect(() => {
    let left = false;
    async function ask() {
      if (document.visibilityState !== 'visible') return;
      const before = sent.current;
      const today = await loadTodaysMark({ client, reportError }, recipeId);
      if (left || busy.current || sent.current !== before) return;
      if (today !== undefined) setErrorId(undefined);
      setMark((known) => {
        // Without an answer it is offered, and the API decides.
        if (today === undefined) return known === 'unknown' ? 'unmarked' : known;
        if (today.day === null) return 'unmarked';
        return known === 'celebrated' ? known : 'marked';
      });
    }
    // The page can come back another day, or after marking it somewhere else.
    const onVisibility = () => void ask();
    void ask();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      left = true;
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [client, reportError, recipeId]);

  async function send() {
    if (busy.current) return;
    busy.current = true;
    setErrorId(undefined);
    const long = setTimeout(() => {
      setSending(true);
    }, LONG_MS);
    const outcome = await markRecipe({ client, reportError }, recipeId);
    clearTimeout(long);
    busy.current = false;
    sent.current += 1;
    if (!onScreen.current) return;
    setSending(false);
    if (outcome.kind === 'failed') setErrorId(outcome.errorId);
    else setMark(outcome.kind === 'marked' ? 'celebrated' : 'already');
  }

  return (
    <MarkView
      mark={mark}
      sending={sending}
      errorId={errorId}
      onMark={() => {
        void send();
      }}
    />
  );
}
