import type { CollectionResponse } from '@cocotta/contracts';
import { useRef, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { ArrivalHeard } from '../../shared/ui/screen/arrival-heard';
import { ScreenInPlace } from '../../shared/ui/screen/screen-focus';
import { usePages } from '../recipes/use-pages';
import { useCollectionNotice } from './collection-handover';
import { loadCollection, saveInCollections } from './collections';
import { PublicCollectionContainer } from './public-collection-container';
import {
  CollectionUnavailableView,
  CollectionView,
  CollectionWaitingView,
  type RecipeMark,
} from './collection-view';

type Entry = CollectionResponse['recipes'][number];

/** What a page brings: the collection with some of its recipes, or that it is not there. */
type CollectionPage =
  | (CollectionResponse & { readonly missing: false })
  | { readonly missing: true; readonly recipes: readonly Entry[]; readonly next: null };

const MISSING: CollectionPage = { missing: true, recipes: [], next: null };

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
  const { recipes, first, last, ...more } = usePages<Entry, CollectionPage>(id, async (after) => {
    const outcome = await loadCollection({ client, reportError }, id, after);
    if (outcome.kind === 'failed') return undefined;
    return outcome.kind === 'missing' ? MISSING : { ...outcome.collection, missing: false };
  });
  const [retrying, setRetrying] = useState(false);
  // Another tab can delete it at any moment, also before the next page.
  const [deleted, setDeleted] = useState(false);
  const missing = deleted || last?.missing === true;
  // What was done with each recipe since the page arrived.
  const [marks, setMarks] = useState<Readonly<Record<string, RecipeMark>>>({});
  // The recipes under way: a second press on one does nothing, and the others do not wait for it. A ref,
  // and not the state, so that it is known before React renders again.
  const busy = useRef(new Set<string>());
  const notice = useCollectionNotice(first !== undefined && !missing);

  /** Takes a recipe out, or puts it back. */
  async function change(recipeId: string, out: boolean) {
    if (busy.current.has(recipeId)) return;
    busy.current.add(recipeId);
    const outcome = await saveInCollections({ client, reportError }, recipeId, {
      add: out ? [] : [id],
      remove: out ? [id] : [],
    });
    busy.current.delete(recipeId);
    // Another tab deleted the whole collection.
    if (!outcome.ok && outcome.stale) {
      setDeleted(true);
      return;
    }
    setMarks((all) => ({ ...all, [recipeId]: { out: out === outcome.ok, failed: !outcome.ok } }));
  }

  // Someone else's, if it is public. Otherwise the page says that it is not there (c12 of M4).
  if (first?.missing === true) {
    const collection = (
      <PublicCollectionContainer id={id} client={client} reportError={reportError} />
    );
    // «Reintentar» had the focus, and there was no title to give it to until now.
    return retrying ? <ScreenInPlace>{collection}</ScreenInPlace> : collection;
  }
  const screen = () => {
    // It takes the place of the collection, whose button had the focus.
    if (missing) {
      return (
        <ScreenInPlace>
          <CollectionUnavailableView />
        </ScreenInPlace>
      );
    }
    if (first === undefined) {
      return (
        <CollectionWaitingView
          status={more.status === 'failed' ? 'failed' : retrying ? 'retrying' : 'loading'}
          onRetry={() => {
            setRetrying(true);
            more.onRetry();
          }}
        />
      );
    }
    return (
      <CollectionView
        // How many there are is of the first page, and the marks tell what changed since then.
        collection={{ ...first, recipes }}
        more={more}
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
      <ArrivalHeard arrived={first !== undefined} />
    </>
  );
}
