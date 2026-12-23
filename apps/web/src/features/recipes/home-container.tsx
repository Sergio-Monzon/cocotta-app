import { useEffect, useState, type ComponentProps } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSession } from '../../shared/session/session-provider';
import { loadAccount } from '../settings/settings';
import { EXPLORE_LISTS, homeBlocks, type ExploreList } from './home-blocks';
import { HomeView } from './home-view';
import { loadPublicRecipes, type PublicRecipePage } from './recipes';

/** How long the page waits to know who it is for, before it takes the order of anyone. */
const ORDER_DEADLINE_MS = 3000;

interface HomeContainerProps {
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/** The home page at `/`, for anyone. Its two lists come at once, and show once both are here. */
export function HomeContainer({ client, reportError }: HomeContainerProps) {
  const signedIn = useSession().status === 'signed-in';
  const first = useFirstBlock({ client, reportError });
  const [pages, setPages] = useState<
    Readonly<Record<ExploreList, PublicRecipePage>> | 'loading' | 'failed'
  >('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    const load = (list: ExploreList) =>
      loadPublicRecipes({ client, reportError }, { maxMinutes: EXPLORE_LISTS[list].maxMinutes });
    void Promise.all([load('latest'), load('quick')]).then(([latest, quick]) => {
      if (!current) return;
      setPages(latest === undefined || quick === undefined ? 'failed' : { latest, quick });
    });
    return () => {
      current = false;
    };
  }, [client, reportError, attempt]);

  let blocks: ComponentProps<typeof HomeView>['blocks'] = 'loading';
  if (typeof pages === 'string') blocks = pages;
  else if (first !== undefined) blocks = homeBlocks(pages, first);
  return (
    <HomeView
      blocks={blocks}
      signedIn={signedIn}
      onRetry={() => {
        setPages('loading');
        setAttempt((count) => count + 1);
      }}
    />
  );
}

/**
 * Which block goes first: «Rápidas» for whoever cooks every day, and «Novedades» for anyone else, with a
 * session or without it (D-HOMEBLOCKS). It is `undefined` until it is known, and then it never changes, so
 * that the blocks do not trade places under the eyes of the person.
 */
function useFirstBlock({ client, reportError }: HomeContainerProps): ExploreList | undefined {
  const { status } = useSession();
  const [first, setFirst] = useState<ExploreList>();

  useEffect(() => {
    const decide = (list: ExploreList) => {
      setFirst((decided) => decided ?? list);
    };
    if (status === 'signed-out') {
      decide('latest');
      return;
    }
    let current = true;
    if (status === 'signed-in') {
      void loadAccount({ client, reportError }).then((outcome) => {
        if (!current) return;
        decide(outcome.ok && outcome.account.onboardingAnswer === 'diario' ? 'quick' : 'latest');
      });
    }
    // Without network the session may never be known, nor the account arrive.
    const deadline = setTimeout(() => {
      decide('latest');
    }, ORDER_DEADLINE_MS);
    return () => {
      current = false;
      clearTimeout(deadline);
    };
  }, [client, reportError, status]);
  return first;
}
