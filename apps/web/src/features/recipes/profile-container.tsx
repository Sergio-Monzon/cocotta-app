import type { PublicProfileResponse } from '@cocotta/contracts';
import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { ArrivalHeard } from '../../shared/ui/screen/arrival-heard';
import { ScreenInPlace } from '../../shared/ui/screen/screen-focus';
import { loadPublicCollectionsOf, type PublicCollectionSummary } from '../collections/collections';
import { ProfileCollections } from '../collections/profile-collections';
import { ProfileUnavailableView, ProfileView, ProfileWaitingView } from './profile-view';
import { RecipePagesView } from './recipe-pages-view';
import { loadProfile } from './recipes';
import { useRecipePages } from './use-recipe-pages';

interface ProfileContainerProps {
  /** The alias of the address, without its «@». */
  alias: string;
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

type Load =
  | { readonly kind: 'loading' | 'failed' }
  | { readonly kind: 'missing' }
  | {
      readonly kind: 'loaded';
      readonly profile: PublicProfileResponse;
      readonly collections: readonly PublicCollectionSummary[];
    };

/** The public profile at `/@alias`, with a session or without it (ADR-0018 § 7). */
export function ProfileContainer({ alias, client, reportError }: ProfileContainerProps) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const pages = useRecipePages({ client, reportError, alias, attempt });

  useEffect(() => {
    let current = true;
    // Together, so that nothing moves the recipes down once they are on the page.
    void Promise.all([
      loadProfile({ client, reportError }, alias),
      loadPublicCollectionsOf({ client, reportError }, alias),
    ]).then(([outcome, collections]) => {
      if (!current) return;
      if (outcome.kind !== 'loaded') setLoad(outcome);
      else setLoad(collections ? { ...outcome, collections } : { kind: 'failed' });
    });
    return () => {
      current = false;
    };
  }, [client, reportError, alias, attempt]);

  const screen = () => {
    if (load.kind === 'missing' || load.kind === 'loaded') {
      const profile =
        load.kind === 'missing' ? (
          <ProfileUnavailableView />
        ) : (
          <ProfileView
            profile={load.profile}
            collections={
              load.collections.length > 0 && (
                <ProfileCollections
                  collections={load.collections}
                  recipesShown={pages.recipes.length}
                />
              )
            }
          >
            <RecipePagesView pages={pages} byline={false} />
          </ProfileView>
        );
      // «Reintentar» had the focus, and there was no title to give it to until now.
      return attempt > 0 ? <ScreenInPlace>{profile}</ScreenInPlace> : profile;
    }
    return (
      <ProfileWaitingView
        pages={{
          recipes: [],
          status: load.kind,
          onRetry: () => {
            setLoad({ kind: 'loading' });
            setAttempt((count) => count + 1);
          },
        }}
      />
    );
  };
  return (
    <>
      {screen()}
      <ArrivalHeard arrived={load.kind === 'loaded' || load.kind === 'missing'} />
    </>
  );
}
