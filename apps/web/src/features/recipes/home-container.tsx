import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSession } from '../../shared/session/session-provider';
import { mayBeSignedIn } from '../../shared/session/signed-in-mark';
import { useCollectionPages } from '../collections/use-collection-pages';
import { loadAccount } from '../settings/settings';
import { HomeView } from './home-view';
import { listPlace } from './list-place';
import { QUICK_MINUTES } from './recipe-routes';
import { loadPublicRecipes } from './recipes';
import type { MorePages } from './use-pages';
import { useRecipePages } from './use-recipe-pages';

/** How many recipes the page starts with. «Ver más» shows the rest. */
const FIRST_RECIPES = 6;

/** How long the page waits to know who it is for, before it goes on as for anyone. */
const WHO_DEADLINE_MS = 3000;

interface Dependencies {
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

interface HomeContainerProps extends Dependencies {
  /** Whether the address is the one of the tab «Colecciones». */
  inCollections: boolean;
}

/** The home page at `/`, for anyone. All of it shows at once, so that nothing moves what is being read. */
export function HomeContainer({ inCollections, client, reportError }: HomeContainerProps) {
  const signedIn = useSession().status === 'signed-in';
  const offersQuick = useQuickOffer({ client, reportError });
  const recipes = useRecipePages({ client, reportError, returning: !inCollections });
  const collections = useCollectionPages({ client, reportError }, inCollections);
  // Whoever comes back to one that was not among the first ones finds it.
  const [short, setShort] = useState(
    () => inCollections || (listPlace()?.shown ?? 0) <= FIRST_RECIPES,
  );
  const shortened = short && recipes.recipes.length > FIRST_RECIPES;
  return (
    <HomeView
      waiting={waitingFor(
        [
          [recipes, recipes.recipes.length],
          [collections, collections.collections.length],
        ],
        offersQuick !== undefined,
      )}
      recipes={
        shortened
          ? {
              ...recipes,
              recipes: recipes.recipes.slice(0, FIRST_RECIPES),
              onMore: () => {
                setShort(false);
              },
            }
          : recipes
      }
      collections={collections}
      inCollections={inCollections}
      offersQuick={offersQuick === true}
      signedIn={signedIn}
    />
  );
}

/** How bringing the first page of every list goes, or nothing once they are here and `known` is true. */
function waitingFor(
  lists: readonly (readonly [MorePages, number])[],
  known: boolean,
): MorePages | undefined {
  const pending = lists
    .filter(([{ status }, count]) => count === 0 && status !== 'ready')
    .map(([list]) => list);
  if (pending.length === 0 && known) return undefined;
  const failed = pending.filter(({ status }) => status === 'failed');
  return {
    status: failed.length > 0 ? 'failed' : 'loading',
    onRetry: () => {
      for (const list of failed) list.onRetry();
    },
  };
}

/**
 * Whether the quick recipes have a link: for whoever cooks every day, if there are any (D-EXPLORETABS).
 * It is `undefined` until it is known, and then it never changes, so that the link does not push the
 * recipes down under the eyes of the person. Where nobody has signed in, there is nobody to wait for.
 */
function useQuickOffer({ client, reportError }: Dependencies): boolean | undefined {
  const { status } = useSession();
  const [offers, setOffers] = useState(() =>
    status === 'unknown' && !mayBeSignedIn() ? false : undefined,
  );
  const decided = offers !== undefined;

  useEffect(() => {
    if (decided) return;
    const decide = (offered: boolean) => {
      setOffers(offered);
    };
    if (status === 'signed-out') {
      decide(false);
      return;
    }
    let current = true;
    const ask = async () => {
      const outcome = await loadAccount({ client, reportError });
      if (!outcome.ok || outcome.account.onboardingAnswer !== 'diario') return false;
      const quick = await loadPublicRecipes({ client, reportError }, { maxMinutes: QUICK_MINUTES });
      return quick !== undefined && quick.recipes.length > 0;
    };
    if (status === 'signed-in') {
      void ask().then((offered) => {
        if (current) decide(offered);
      });
    }
    // Without network the session may never be known, nor the account arrive.
    const deadline = setTimeout(() => {
      decide(false);
    }, WHO_DEADLINE_MS);
    return () => {
      current = false;
      clearTimeout(deadline);
    };
  }, [client, decided, reportError, status]);
  return offers;
}
