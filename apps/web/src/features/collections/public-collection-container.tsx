import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { ArrivalHeard } from '../../shared/ui/screen/arrival-heard';
import { ScreenInPlace } from '../../shared/ui/screen/screen-focus';
import { useRecipePages } from '../recipes/use-recipe-pages';
import { collectionHref } from './collection-routes';
import { CollectionUnavailableView, CollectionWaitingView } from './collection-view';
import { loadPublicCollection, type PublicCollectionOutcome } from './collections';
import { PublicCollectionView } from './public-collection-view';

interface PublicCollectionContainerProps {
  /** The id of the collection, from the address. */
  id: string;
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
  /** Whether nobody is signed in, who may be its owner. */
  signedOut?: boolean;
}

/** A public collection, for whoever did not make it, with a session or without it (c11 of M4). */
export function PublicCollectionContainer({
  id,
  client,
  reportError,
  signedOut = false,
}: PublicCollectionContainerProps) {
  const [load, setLoad] = useState<
    PublicCollectionOutcome | { readonly kind: 'loading' | 'retrying' }
  >({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const pages = useRecipePages({ client, reportError, collection: id, attempt });

  useEffect(() => {
    let current = true;
    void loadPublicCollection({ client, reportError }, id).then((outcome) => {
      if (current) setLoad(outcome);
    });
    return () => {
      current = false;
    };
  }, [client, reportError, id, attempt]);

  const screen = () => {
    if (load.kind === 'loaded' || load.kind === 'missing') {
      const collection =
        load.kind === 'loaded' ? (
          <PublicCollectionView collection={load.collection} pages={pages} />
        ) : (
          <CollectionUnavailableView signInFor={signedOut ? collectionHref(id) : undefined} />
        );
      // «Reintentar» had the focus, and there was no title to give it to until now.
      return attempt > 0 ? <ScreenInPlace>{collection}</ScreenInPlace> : collection;
    }
    return (
      <CollectionWaitingView
        status={load.kind}
        onRetry={() => {
          setLoad({ kind: 'retrying' });
          setAttempt((count) => count + 1);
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
