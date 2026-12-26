import type { CollectionFields } from '@cocotta/domain';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { ArrivalHeard } from '../../shared/ui/screen/arrival-heard';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { usePages, type PageOf } from '../recipes/use-pages';
import { CollectionFormView, type FormFailure } from './collection-form-view';
import { handOverCollection } from './collection-handover';
import { collectionHref, COOKBOOK_PATH, openedFromCollection } from './collection-routes';
import {
  deleteCollection,
  loadCollection,
  loadCovers,
  saveCollection,
  type CollectionOutcome,
} from './collections';
import type { Cover } from './cover-sheet';
import { CollectionUnavailableView, CollectionWaitingView } from './collection-view';

interface NewCollectionContainerProps {
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/**
 * One thing at a time: what the form asked for and why the last one failed. `run` does nothing while
 * another one is under way, and tells `then` how it ended only if the screen is still there.
 */
function useFormAction() {
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState<FormFailure>();
  // A ref, and not the state, so that two presses before React renders again do it once.
  const busy = useRef(false);
  const onScreen = useOnScreen();
  async function run<Outcome>(ask: () => Promise<Outcome>, then: (outcome: Outcome) => void) {
    if (busy.current) return;
    busy.current = true;
    setWorking(true);
    setFailure(undefined);
    const outcome = await ask();
    busy.current = false;
    if (!onScreen.current) return;
    setWorking(false);
    then(outcome);
  }
  return { working, failure, setFailure, run };
}

/**
 * «Nueva colección» (c3 of M4), at `/collections/new`. The collection takes its place in the history, so
 * that «Atrás» never comes back to a form that is done.
 */
export function NewCollectionContainer({ client, reportError }: NewCollectionContainerProps) {
  const [, navigate] = useLocation();
  const { working, failure, setFailure, run } = useFormAction();
  return (
    <CollectionFormView
      working={working}
      failure={failure}
      onSubmit={(fields) => {
        void run(
          () => saveCollection({ client, reportError }, undefined, fields),
          (outcome) => {
            if (outcome.kind === 'saved') navigate(collectionHref(outcome.id), { replace: true });
            else if (outcome.kind === 'failed') {
              setFailure({ action: 'save', ...outcome.failure });
            }
          },
        );
      }}
    />
  );
}

/** «Editar la colección» (c8 and c9 of M4), at `/collections/:id/edit`, where it is also deleted. */
export function EditCollectionContainer({
  id,
  client,
  reportError,
}: NewCollectionContainerProps & {
  /** The id of the collection, from the address. */
  id: string;
}) {
  const [, navigate] = useLocation();
  const [load, setLoad] = useState<CollectionOutcome | { readonly kind: 'loading' }>({
    kind: 'loading',
  });
  const [attempt, setAttempt] = useState(0);
  // The recipes that can represent it arrive with it, so that nothing moves what is being read.
  const covers = usePages<Cover, PageOf<Cover>>(
    `covers:${id}`,
    async (after) => {
      const page = await loadCovers({ client, reportError }, id, after);
      // A list of pages calls recipes what it has.
      return page && { recipes: page.covers, next: page.next };
    },
    false,
  );
  const [retried, setRetried] = useState(false);
  const { working, failure, setFailure, run } = useFormAction();

  useEffect(() => {
    let current = true;
    void loadCollection({ client, reportError }, id).then((outcome) => {
      if (current) setLoad(outcome);
    });
    return () => {
      current = false;
    };
  }, [client, reportError, id, attempt]);

  function save(fields: CollectionFields, cover?: string) {
    void run(
      () => saveCollection({ client, reportError }, id, { ...fields, cover }),
      (outcome) => {
        if (outcome.kind === 'failed') {
          setFailure({ action: 'save', ...outcome.failure });
          return;
        }
        if (outcome.kind === 'missing') {
          setLoad({ kind: 'missing' });
          return;
        }
        handOverCollection({ kind: 'saved' });
        // Its page is already in the history, before this one.
        if (openedFromCollection(window.history.state)) window.history.back();
        else navigate(collectionHref(id), { replace: true });
      },
    );
  }

  function remove(name: string) {
    void run(
      () => deleteCollection({ client }, id),
      (refused) => {
        if (refused !== undefined) {
          setFailure({ action: 'delete', ...refused });
          return;
        }
        handOverCollection({ kind: 'deleted', name });
        navigate(COOKBOOK_PATH, { replace: true });
      },
    );
  }

  const screen = () => {
    if (load.kind === 'missing') return <CollectionUnavailableView />;
    if (load.kind !== 'loaded' || covers.first === undefined) {
      // Without the collection there are no covers either: only its own answer says that it is not there.
      const failed =
        load.kind === 'failed' || (load.kind === 'loaded' && covers.status === 'failed');
      return (
        <CollectionWaitingView
          status={failed ? 'failed' : retried ? 'retrying' : 'loading'}
          onRetry={() => {
            setRetried(true);
            if (load.kind === 'failed') {
              setLoad({ kind: 'loading' });
              setAttempt((count) => count + 1);
            }
            if (covers.status === 'failed') covers.onRetry();
          }}
        />
      );
    }
    const { collection } = load;
    return (
      <CollectionFormView
        editing={collection}
        covers={covers}
        working={working}
        failure={failure}
        onSubmit={save}
        onDelete={() => {
          remove(collection.name);
        }}
      />
    );
  };
  return (
    <>
      {screen()}
      <ArrivalHeard
        arrived={load.kind === 'missing' || (load.kind === 'loaded' && covers.first !== undefined)}
      />
    </>
  );
}
