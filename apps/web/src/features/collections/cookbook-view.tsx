import { useId } from 'react';
import { FormattedMessage } from 'react-intl';

import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { Status } from '../../shared/ui/molecules/status/status';
import { RetryButton } from '../../shared/ui/screen/retry-button';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { RECIPES_PATH } from '../recipes/recipe-routes';
import { CollectionRow } from './collection-row';
import { collectionHref, NEW_COLLECTION_PATH } from './collection-routes';
import type { CollectionSummary } from './collections';
import styles from './collections.module.css';

/** Why the collections are not there: they are on their way, for the first time or not, or failed. */
export type CookbookWait = 'loading' | 'retrying' | 'failed';

interface CookbookViewProps {
  /** How many recipes the person has. Absent while nobody knows. */
  recipeCount?: number | undefined;
  /** The last one created first. */
  collections: readonly CollectionSummary[] | CookbookWait;
  /** The name of the collection that was just deleted, to say so. */
  deletedName?: string | undefined;
  onRetry: () => void;
}

/**
 * «Tu recetario» (c1 and c2 of M4): the way to «Mis recetas» and the collections of whoever is signed in.
 * While they arrive it never says that there are none.
 */
export function CookbookView({
  recipeCount,
  collections,
  deletedName,
  onRetry,
}: CookbookViewProps) {
  const titleId = useId();
  const waiting = typeof collections === 'string';
  const failed = collections === 'failed';
  return (
    <div className={styles.screen}>
      <div className={styles.group}>
        <ScreenTitle>
          <FormattedMessage id="recetario.titulo" />
        </ScreenTitle>
        {/* Its live region is on the page before the message goes in, so that it is announced. */}
        <div className={deletedName === undefined ? styles.silent : undefined}>
          <Status tone="success">
            {deletedName !== undefined && (
              <FormattedMessage id="receta.borrada" values={{ titulo: deletedName }} />
            )}
          </Status>
        </div>
        <div className={styles.first}>
          <CollectionRow
            href={RECIPES_PATH}
            name={<FormattedMessage id="recetas.titulo" />}
            count={recipeCount}
          />
        </div>
      </div>
      <section className={styles.section}>
        <h2 id={titleId} className={styles.heading}>
          <FormattedMessage id="recetario.colecciones" />
        </h2>
        <div className={waiting ? undefined : styles.silent}>
          <Status tone={failed ? 'error' : 'info'}>
            {waiting && <FormattedMessage id={failed ? 'recetario.error' : 'recetario.cargando'} />}
          </Status>
        </div>
        {(failed || collections === 'retrying') && (
          <RetryButton inactive={!failed} onClick={onRetry} />
        )}
        {!waiting && collections.length === 0 && (
          <p className={styles.lead}>
            <FormattedMessage id="recetario.colecciones.ninguna" />
          </p>
        )}
        {!waiting && collections.length > 0 && (
          // A list without marks is no list for VoiceOver unless it says so.
          <ul role="list" aria-labelledby={titleId} className={styles.list}>
            {collections.map(({ id, name, recipeCount: count, public: isPublic }) => (
              <li key={id}>
                <CollectionRow
                  href={collectionHref(id)}
                  name={name}
                  count={count}
                  isPublic={isPublic}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
      <ButtonLink
        href={NEW_COLLECTION_PATH}
        labelId="coleccion.nueva"
        icon="plus"
        variant="secondary"
      />
    </div>
  );
}
