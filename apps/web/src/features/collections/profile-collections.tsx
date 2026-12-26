import { useRef } from 'react';

import { keepListPlace } from '../recipes/list-place';
import { FROM_CARD_STATE } from '../recipes/recipe-routes';
import { useListReturn } from '../recipes/use-list-return';
import { CollectionRow } from './collection-row';
import { collectionHref } from './collection-routes';
import type { PublicCollectionSummary } from './collections';
import styles from './collections.module.css';

interface ProfileCollectionsProps {
  /** The public ones of a profile that have something to show, one at least. */
  collections: readonly PublicCollectionSummary[];
  /** How many recipes the other tab has, for whoever comes back. */
  recipesShown: number;
  /** The id of its title. */
  titleId: string;
}

/** The public collections of a profile (D-PROFILETABS). */
export function ProfileCollections({
  collections,
  recipesShown,
  titleId,
}: ProfileCollectionsProps) {
  const list = useRef<HTMLUListElement>(null);
  useListReturn(list, collectionHref);
  return (
    // A list without marks is no list for VoiceOver unless it says so.
    <ul
      ref={list}
      role="list"
      aria-labelledby={titleId}
      className={[styles.list, styles.spaced].join(' ')}
    >
      {collections.map(({ id, name, recipeCount }) => (
        <li key={id}>
          <CollectionRow
            drawn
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
  );
}
