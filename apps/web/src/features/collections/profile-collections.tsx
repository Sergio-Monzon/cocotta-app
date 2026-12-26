import { useId, useRef, useState } from 'react';
import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { keepListPlace, listPlace } from '../recipes/list-place';
import { useNewRecipeFocus } from '../recipes/more-pages-view';
import { FROM_CARD_STATE } from '../recipes/recipe-routes';
import { useListReturn } from '../recipes/use-list-return';
import { CollectionRow } from './collection-row';
import { collectionHref } from './collection-routes';
import type { PublicCollectionSummary } from './collections';
import styles from './collections.module.css';

/** How many show at first, so that the recipes under them are not far. */
const FEW = 3;

interface ProfileCollectionsProps {
  /** The public ones of a profile that have something to show, one at least. */
  collections: readonly PublicCollectionSummary[];
  /** How many recipes the list under them has, for whoever comes back. */
  recipesShown: number;
}

/** The public collections of a profile (c10 of M4). */
export function ProfileCollections({ collections, recipesShown }: ProfileCollectionsProps) {
  const titleId = useId();
  const list = useRef<HTMLUListElement>(null);
  // Whoever comes back from one of the others finds them all again.
  const [all, setAll] = useState(() => {
    const opened = listPlace()?.opened;
    return collections.slice(FEW).some(({ id }) => id === opened);
  });
  const shown = all ? collections : collections.slice(0, FEW);
  useListReturn(list, collectionHref);
  useNewRecipeFocus(list, shown.length);
  return (
    <section className={styles.section}>
      <h2 id={titleId} className={styles.heading}>
        <FormattedMessage id="recetario.colecciones" />
      </h2>
      {/* A list without marks is no list for VoiceOver unless it says so. */}
      <ul ref={list} role="list" aria-labelledby={titleId} className={styles.list}>
        {shown.map(({ id, name, recipeCount }) => (
          <li key={id}>
            <CollectionRow
              href={collectionHref(id)}
              state={FROM_CARD_STATE}
              onOpen={() => {
                keepListPlace({ opened: id, shown: recipesShown });
              }}
              name={name}
              count={recipeCount}
            />
          </li>
        ))}
      </ul>
      {shown.length < collections.length && (
        <div className={styles.all}>
          <Button
            variant="secondary"
            labelId="perfil.colecciones.todas"
            onClick={() => {
              setAll(true);
            }}
          />
        </div>
      )}
    </section>
  );
}
