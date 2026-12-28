import { COLLECTION_LIMITS, parseCollection } from '@cocotta/domain';
import { useLayoutEffect, useRef, useState, type SubmitEvent } from 'react';
import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Checkbox } from '../../shared/ui/atoms/checkbox/checkbox';
import { Sheet } from '../../shared/ui/molecules/sheet/sheet';
import { Status } from '../../shared/ui/molecules/status/status';
import { TextField } from '../../shared/ui/molecules/text-field/text-field';
import { RetryButton } from '../../shared/ui/screen/retry-button';
import { FailureMessage } from './collection-message';
import type { CollectionFailure, CollectionOfRecipe } from './collections';
import styles from './collections.module.css';

/** What the person asks for, all at once. */
export interface SaveChanges {
  readonly added: readonly CollectionOfRecipe[];
  readonly removed: readonly CollectionOfRecipe[];
  /** The name of a new one with the recipe inside, as the domain keeps it. */
  readonly created?: string | undefined;
}

interface SaveSheetProps {
  open: boolean;
  collections: readonly CollectionOfRecipe[] | 'loading' | 'failed';
  /** The recipe is of whoever is signed in, and private: nobody else will see it, wherever it is kept. */
  ownPrivate: boolean;
  /** While it saves: its buttons do nothing. */
  working: boolean;
  failure?: CollectionFailure | undefined;
  onSave: (changes: SaveChanges) => void;
  onRetry: () => void;
  /** Closes it and changes nothing. */
  onClose: () => void;
}

/**
 * Where to keep a recipe (c5, c6 and c6b of M4). Nothing changes until its button, and a new collection is
 * created together with the boxes that were touched. Whoever has none is asked for a name at once. The
 * page gives it another `key` each time it opens.
 */
export function SaveSheet({
  open,
  collections: now,
  ownPrivate,
  working,
  failure,
  onSave,
  onRetry,
  onClose,
}: SaveSheetProps) {
  // What it showed when it closed stays while it moves away: saving changes the list at that moment.
  const [collections, setCollections] = useState(now);
  if (open && collections !== now) setCollections(now);
  // Only what the person touched, so that a list that arrives again keeps it.
  const [touched, setTouched] = useState<Readonly<Record<string, boolean>>>({});
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [unnamed, setUnnamed] = useState(false);
  const [retried, setRetried] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const newOne = useRef<HTMLButtonElement>(null);

  // What had the focus goes away with each step: it goes to the title of the new one or, coming back, to
  // the button that opened it.
  const stepped = useRef(false);
  useLayoutEffect(() => {
    if (stepped.current) (naming ? title : newOne).current?.focus();
    stepped.current = false;
  }, [naming]);
  const goTo = (step: boolean) => {
    stepped.current = true;
    setNaming(step);
  };

  const list = typeof collections === 'string' ? [] : collections;
  const ready = typeof collections !== 'string';
  const first = ready && list.length === 0;
  const isIn = (one: CollectionOfRecipe) => touched[one.id] ?? one.hasRecipe;
  const changes = {
    added: list.filter((one) => isIn(one) && !one.hasRecipe),
    removed: list.filter((one) => !isIn(one) && one.hasRecipe),
  };

  function create(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    const result = parseCollection({ name, description: '', public: false });
    if (result.ok) {
      onSave({ ...changes, created: result.collection.name });
      return;
    }
    setUnnamed(true);
    content.current?.querySelector('input')?.focus();
  }

  const refusal = (
    <Status tone="error">{failure !== undefined && <FailureMessage failure={failure} />}</Status>
  );
  const named = naming && !first;
  return (
    <Sheet
      open={open}
      titleId={named ? 'coleccion.nueva' : 'coleccion.guardar'}
      titleRef={title}
      onClose={onClose}
      pinnedActions
      actions={
        // Nothing at all without them, or its foot would stay empty.
        ready && !first && !naming ? (
          <>
            {refusal}
            <Button
              size="detail"
              labelId="coleccion.cambiar"
              inactive={working}
              onClick={() => {
                onSave(changes);
              }}
            />
          </>
        ) : undefined
      }
    >
      <div ref={content} className={styles.sheet}>
        {!ready && (
          <Status tone={collections === 'failed' ? 'error' : 'info'}>
            <FormattedMessage
              id={collections === 'failed' ? 'recetario.error' : 'recetario.cargando'}
            />
          </Status>
        )}
        {(collections === 'failed' || (collections === 'loading' && retried)) && (
          <RetryButton
            inactive={collections === 'loading'}
            next={title}
            onClick={() => {
              setRetried(true);
              onRetry();
            }}
          />
        )}
        {ready && (first || naming) && (
          <form noValidate className={styles.sheet} onSubmit={create}>
            <p className={styles.lead}>
              <FormattedMessage
                id={first ? 'coleccion.guardar.ninguna' : 'coleccion.guardar.nombre.ayuda'}
              />
            </p>
            <TextField
              labelId="coleccion.nombre"
              value={name}
              onChange={(text) => {
                setName(text);
                setUnnamed(false);
              }}
              maxLength={COLLECTION_LIMITS.name}
              {...(unnamed ? { errorId: 'coleccion.error.nombre' as const } : {})}
            />
            {refusal}
            <Button
              type="submit"
              size="detail"
              labelId="coleccion.guardar.crear"
              inactive={working}
            />
            {named && (
              <Button
                variant="neutral"
                labelId="coleccion.guardar.volver"
                onClick={() => {
                  goTo(false);
                }}
              />
            )}
          </form>
        )}
        {ready && !first && !naming && (
          <>
            <div>
              {list.map((one) => (
                <Checkbox
                  key={one.id}
                  labelId="coleccion.nombre.suyo"
                  values={{ nombre: one.name }}
                  helpId={
                    !one.public
                      ? 'coleccion.quien.privada'
                      : ownPrivate
                        ? 'coleccion.quien.publica.receta_privada'
                        : 'coleccion.quien.publica'
                  }
                  checked={isIn(one)}
                  onChange={(checked) => {
                    setTouched({ ...touched, [one.id]: checked });
                  }}
                />
              ))}
            </div>
            <Button
              ref={newOne}
              variant="secondary"
              icon="plus"
              labelId="coleccion.nueva"
              onClick={() => {
                goTo(true);
              }}
            />
          </>
        )}
      </div>
    </Sheet>
  );
}
