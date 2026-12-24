import { useEffect, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { Button } from '../../shared/ui/atoms/button/button';
import { Status } from '../../shared/ui/molecules/status/status';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import {
  loadCollectionsOf,
  saveInCollections,
  type CollectionFailure,
  type CollectionOfRecipe,
} from './collections';
import { FailureMessage, namesOf } from './collection-message';
import styles from './collections.module.css';
import { SaveSheet, type SaveChanges } from './save-sheet';

interface SaveInCollectionProps {
  recipeId: string;
  /** It is of whoever is signed in, and private. */
  ownPrivate?: boolean;
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/**
 * Keeping a recipe in the collections of whoever is signed in (c4 to c6b of M4): the button, which also
 * says in how many it is, the sheet that it opens and, under the button, what was done.
 */
export function SaveInCollection({
  recipeId,
  ownPrivate = false,
  client,
  reportError,
}: SaveInCollectionProps) {
  const intl = useIntl();
  const [collections, setCollections] = useState<
    readonly CollectionOfRecipe[] | 'loading' | 'failed'
  >('loading');
  const [attempt, setAttempt] = useState(0);
  // A new number each time that it opens, so that it starts from what is saved.
  const [sheet, setSheet] = useState({ open: false, number: 0 });
  const [failure, setFailure] = useState<CollectionFailure>();
  const [working, setWorking] = useState(false);
  const [done, setDone] = useState<SaveChanges>();
  // A ref, and not the state, so that two presses before React renders again do it once.
  const busy = useRef(false);
  const onScreen = useOnScreen();

  useEffect(() => {
    let current = true;
    void loadCollectionsOf({ client, reportError }, recipeId).then((arrived) => {
      if (current) setCollections(arrived ?? 'failed');
    });
    return () => {
      current = false;
    };
  }, [client, reportError, recipeId, attempt]);

  const count =
    typeof collections === 'string' ? 0 : collections.filter((one) => one.hasRecipe).length;
  const close = () => {
    setFailure(undefined);
    setSheet(({ number }) => ({ open: false, number }));
  };

  async function save(changes: SaveChanges) {
    if (busy.current) return;
    const { added, removed, created } = changes;
    if (added.length + removed.length === 0 && created === undefined) {
      close();
      return;
    }
    busy.current = true;
    const asked = sheet.number;
    setWorking(true);
    setFailure(undefined);
    const outcome = await saveInCollections({ client, reportError }, recipeId, {
      add: added.map(({ id }) => id),
      remove: removed.map(({ id }) => id),
      ...(created === undefined ? {} : { create: created }),
    });
    busy.current = false;
    if (!onScreen.current) return;
    setWorking(false);
    if (outcome.ok) {
      setCollections(outcome.collections);
      setDone(changes);
      // The person may have closed it meanwhile, and opened it again for something else.
      setSheet((now) => (now.number === asked ? { ...now, open: false } : now));
      return;
    }
    setFailure(outcome.failure);
    if (!outcome.stale) return;
    // The person sees the list of now, with what they had chosen of the ones that are left.
    const now = await loadCollectionsOf({ client, reportError }, recipeId);
    if (now === undefined) return;
    setCollections(now);
    const left = new Set(now.map(({ id }) => id));
    const gone = [...added, ...removed].filter(({ id }) => !left.has(id)).map(({ name }) => name);
    setFailure({ ...outcome.failure, gone });
  }

  const into = [
    ...(done?.added ?? []).map(({ name }) => name),
    ...(done?.created === undefined ? [] : [done.created]),
  ];
  // The sheet says what failed, unless the person closed it while it saved.
  const unheard = sheet.open ? undefined : failure;
  const from = (done?.removed ?? []).map(({ name }) => name);
  return (
    <div className={styles.send}>
      <Button
        variant="secondary"
        icon={count === 0 ? 'bookmark' : 'check'}
        labelId={count === 0 ? 'coleccion.guardar' : 'coleccion.guardar.en'}
        values={{ n: count }}
        onClick={() => {
          setFailure(undefined);
          // So that the same message is said again.
          setDone(undefined);
          setSheet(({ number }) => ({ open: true, number: number + 1 }));
        }}
      />
      {/* Its live region is on the page before the message goes in, so that it is announced. */}
      <div className={done === undefined ? undefined : styles.after}>
        <Status tone="success">
          {done !== undefined && (
            <FormattedMessage
              id="coleccion.guardar.hecho"
              values={{
                cambio: from.length === 0 ? 'puesta' : into.length === 0 ? 'quitada' : 'ambas',
                puestas: namesOf(intl, into),
                quitadas: namesOf(intl, from),
              }}
            />
          )}
        </Status>
      </div>
      <div className={unheard === undefined ? undefined : styles.after}>
        <Status tone="error">
          {unheard !== undefined && (
            <FailureMessage
              failure={
                unheard.errorId === 'coleccion.guardar.sin_conexion'
                  ? { errorId: 'coleccion.guardar.sin_conexion.cerrada' }
                  : unheard
              }
            />
          )}
        </Status>
      </div>
      <SaveSheet
        key={sheet.number}
        open={sheet.open}
        collections={collections}
        ownPrivate={ownPrivate}
        working={working}
        failure={sheet.open ? failure : undefined}
        onSave={(changes) => {
          void save(changes);
        }}
        onRetry={() => {
          setCollections('loading');
          setAttempt((number) => number + 1);
        }}
        onClose={close}
      />
    </div>
  );
}
