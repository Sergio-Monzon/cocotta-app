import { useRef } from 'react';

import { keepListPlace } from '../recipes/list-place';
import { useNewRecipeFocus } from '../recipes/more-pages-view';
import { FROM_CARD_STATE } from '../recipes/recipe-routes';
import { useListReturn } from '../recipes/use-list-return';
import { CollectionRow } from './collection-row';
import { collectionHref } from './collection-routes';
import type { PublicCollectionSummary } from './collections';
import styles from './collections.module.css';

interface PublicCollectionRowsProps {
  /** One at least. Each says whose it is, unless the page already does. */
  collections: readonly (PublicCollectionSummary & { readonly alias?: string })[];
  /** How many the list that comes page by page has, for whoever comes back. */
  shown: number;
  /** The id of its title. */
  titleId: string;
}

/** Public collections, of a profile (D-PROFILETABS) or of everyone (D-EXPLORETABS). */
export function PublicCollectionRows({ collections, shown, titleId }: PublicCollectionRowsProps) {
  const list = useRef<HTMLUListElement>(null);
  useListReturn(list, collectionHref);
  useNewRecipeFocus(list, collections.length);
  return (
    // A list without marks is no list for VoiceOver unless it says so.
    <ul
      ref={list}
      role="list"
      aria-labelledby={titleId}
      className={[styles.list, styles.spaced].join(' ')}
    >
      {collections.map(({ id, name, alias, recipeCount, photo }) => (
        <li key={id}>
          <CollectionRow
            photo={photo}
            href={collectionHref(id)}
            state={FROM_CARD_STATE}
            onOpen={() => {
              keepListPlace({ opened: id, shown });
            }}
            name={name}
            alias={alias}
            count={recipeCount}
          />
        </li>
      ))}
    </ul>
  );
}
