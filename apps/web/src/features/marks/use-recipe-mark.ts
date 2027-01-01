import { useEffect, useRef, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { usePressGuard } from '../../shared/ui/screen/use-press-guard';
import {
  loadTodaysMark,
  markRecipe,
  withdrawMark,
  type MarkErrorId,
  type MarkOutcome,
  type WithdrawOutcome,
} from './marks';

/**
 * Whether the recipe is marked today. `celebrated` if the person has just done it here, `already` if
 * they tried and it was, and `withdrawn` if they have just withdrawn it.
 */
export type Mark = 'unknown' | 'unmarked' | 'marked' | 'already' | 'celebrated' | 'withdrawn';

/** How long marking, or withdrawing the mark, can take before the page says that it is at it. */
const LONG_MS = 400;

/** What the person sees after each answer. */
const NEXT = { marked: 'celebrated', already: 'already', withdrawn: 'withdrawn' } as const;

/** What is left of each one when the person goes somewhere else, where it is no longer news. */
const SETTLED: Record<Mark, Mark> = {
  unknown: 'unknown',
  unmarked: 'unmarked',
  marked: 'marked',
  already: 'marked',
  celebrated: 'marked',
  withdrawn: 'unmarked',
};

interface Options {
  readonly recipeId: string;
  readonly client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
  /** Whether there is somebody who can mark it. Until then, it asks for nothing. */
  readonly asks?: boolean;
  /** The part of the screen where the person is, if it has several. It asks again in each one. */
  readonly part?: string;
}

/** The mark of today of a recipe for whoever is signed in, and how to put it and withdraw it (S6 of M5). */
export function useRecipeMark({ recipeId, client, reportError, asks = true, part }: Options) {
  const [mark, setMark] = useState<Mark>('unknown');
  /** The day of the mark that it knows of. Near midnight, it may not be today. */
  const [day, setDay] = useState<string>();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ id: MarkErrorId; times: number }>();
  // Refs, and not the state, so that two presses before React renders again send it once.
  const busy = useRef(false);
  /** How many times it was sent, so that an answer asked for before does not undo it. */
  const sent = useRef(0);
  const onScreen = useOnScreen();
  const guard = usePressGuard(part);

  const [lastPart, setLastPart] = useState(part);
  if (lastPart !== part) {
    setLastPart(part);
    setMark(SETTLED[mark]);
    setError(undefined);
  }

  useEffect(() => {
    if (!asks) return;
    let left = false;
    async function ask() {
      if (document.visibilityState !== 'visible') return;
      const before = sent.current;
      const today = await loadTodaysMark({ client, reportError }, recipeId);
      if (left || busy.current || sent.current !== before) return;
      if (today !== undefined) {
        setError(undefined);
        setDay(today.day ?? undefined);
      }
      setMark((known) => {
        // Without an answer it is offered, and the API decides.
        if (today === undefined) return known === 'unknown' ? 'unmarked' : known;
        if (today.day === null) return 'unmarked';
        return known === 'celebrated' || known === 'already' ? known : 'marked';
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
  }, [client, reportError, recipeId, asks, part]);

  /** Trying `again` leaves the error where it is until the answer. */
  async function send(request: () => Promise<MarkOutcome | WithdrawOutcome>, again = false) {
    if (busy.current || !guard.allows()) return;
    busy.current = true;
    if (!again) setError(undefined);
    // Its notice goes, and the button stays.
    setMark((known) => (known === 'withdrawn' ? 'unmarked' : known));
    const long = setTimeout(() => {
      setSending(true);
    }, LONG_MS);
    const outcome = await request();
    clearTimeout(long);
    busy.current = false;
    sent.current += 1;
    if (!onScreen.current) return;
    setSending(false);
    if (outcome.kind === 'failed') {
      const id = outcome.errorId;
      setError((last) => ({ id, times: (last?.times ?? 0) + 1 }));
      return;
    }
    setError(undefined);
    if (outcome.kind !== 'withdrawn') setDay(outcome.day);
    guard.start();
    setMark(NEXT[outcome.kind]);
  }

  const putMark = (again?: boolean) =>
    void send(() => markRecipe({ client, reportError }, recipeId), again);
  const takeMark = (ofDay: string, again?: boolean) =>
    void send(() => withdrawMark(client, recipeId, ofDay), again);

  return {
    mark,
    /** It is taking long enough to say so. */
    sending,
    /** Why it was not marked, or its mark not withdrawn. */
    errorId: error?.id,
    /** How many times in a row it has failed. */
    errorTimes: error?.times,
    /** Whether a press counts, and is not the second one of a double tap. */
    allows: guard.allows,
    onMark: () => {
      putMark();
    },
    /** Absent while the page does not know of which day the mark is. */
    onWithdraw:
      day === undefined
        ? undefined
        : () => {
            takeMark(day);
          },
    /** Does again what has just failed. */
    onRetry: () => {
      if (mark === 'celebrated' && day !== undefined) takeMark(day, true);
      else putMark(true);
    },
    /** What was under the window of the error ignores the second tap of a double one. */
    onCloseError: () => {
      guard.start();
      setError(undefined);
    },
  };
}
