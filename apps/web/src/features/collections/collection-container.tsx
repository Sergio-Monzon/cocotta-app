import { useEffect, useRef, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { ArrivalHeard } from '../../shared/ui/screen/arrival-heard';
import { useCollectionNotice } from './collection-handover';
import { loadCollection, saveInCollections, type CollectionOutcome } from './collections';
import {
  CollectionUnavailableView,
  CollectionView,
  CollectionWaitingView,
  type RecipeMark,
} from './collection-view';

interface CollectionContainerProps {
  /** The id of the collection, from the address. */
  id: string;
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/** The page of a collection of whoever is signed in (c7 of M4), at `/collections/:id`. */
export function CollectionContainer({ id, client, reportError }: CollectionContainerProps) {
  const [load, setLoad] = useState<CollectionOutcome | { readonly kind: 'loading' | 'retrying' }>({
    kind: 'loading',
  });
  const [attempt, setAttempt] = useState(0);
  // What was done with each recipe since the page arrived.
  const [marks, setMarks] = useState<Readonly<Record<string, RecipeMark>>>({});
  // A ref, and not the state, so that two presses before React renders again do it once.
  const busy = useRef(false);
  const notice = useCollectionNotice(load.kind === 'loaded');

  useEffect(() => {
    let current = true;
    void loadCollection({ client, reportError }, id).then((outcome) => {
      if (current) setLoad(outcome);
    });
    return () => {
      current = false;
    };
  }, [client, reportError, id, attempt]);

  /** Takes a recipe out, or puts it back. */
  async function change(recipeId: string, out: boolean) {
    if (busy.current) return;
    busy.current = true;
    const outcome = await saveInCollections({ client, reportError }, recipeId, {
      add: out ? [] : [id],
      remove: out ? [id] : [],
    });
    busy.current = false;
    // Another tab deleted the whole collection.
    if (!outcome.ok && outcome.stale) {
      setLoad({ kind: 'missing' });
      return;
    }
    setMarks((all) => ({ ...all, [recipeId]: { out: out === outcome.ok, failed: !outcome.ok } }));
  }

  const screen = () => {
    if (load.kind === 'missing') return <CollectionUnavailableView />;
    if (load.kind !== 'loaded') {
      return (
        <CollectionWaitingView
          status={load.kind}
          onRetry={() => {
            setLoad({ kind: 'retrying' });
            setAttempt((count) => count + 1);
          }}
        />
      );
    }
    return (
      <CollectionView
        collection={load.collection}
        saved={notice?.kind === 'saved'}
        marks={marks}
        onRemove={(recipeId) => {
          void change(recipeId, true);
        }}
        onUndo={(recipeId) => {
          void change(recipeId, false);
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
