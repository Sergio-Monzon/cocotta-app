import type { PublicCollectionResponse } from '@cocotta/contracts';
import { FormattedMessage } from 'react-intl';

import { Link } from '../../shared/ui/atoms/link/link';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { Facts } from '../recipes/recipe-facts';
import { RecipePagesView } from '../recipes/recipe-pages-view';
import { FROM_CARD_STATE, profileHref } from '../recipes/recipe-routes';
import type { RecipePages } from '../recipes/use-recipe-pages';
import styles from './collections.module.css';

interface PublicCollectionViewProps {
  collection: PublicCollectionResponse;
  pages: RecipePages;
}

/**
 * The collection of someone else (c11 of M4): whose it is, and the recipes of it that anyone can see, with
 * the cards of always. The others do not show nor count (ADR-0019 § 4).
 */
export function PublicCollectionView({
  collection: { name, alias, description, recipeCount },
  pages,
}: PublicCollectionViewProps) {
  // Between the two requests, the last one can stop being public.
  const empty = recipeCount === 0 || (pages.status === 'ready' && pages.recipes.length === 0);
  return (
    <div className={styles.screen}>
      <div className={styles.group}>
        <ScreenTitle>{name}</ScreenTitle>
        <div className={styles.owner}>
          <span>
            <FormattedMessage id="coleccion.de" />
          </span>
          <Link
            href={profileHref(alias)}
            labelId="perfil.alias"
            values={{ alias }}
            state={FROM_CARD_STATE}
          />
        </div>
        {description !== '' && <p className={styles.description}>{description}</p>}
        {empty ? (
          <p className={styles.lead}>
            <FormattedMessage id="coleccion.sin_recetas" />
          </p>
        ) : (
          <Facts>
            <span>
              <FormattedMessage id="coleccion.cuantas" values={{ n: recipeCount }} />
            </span>
          </Facts>
        )}
      </div>
      {!empty && <RecipePagesView pages={pages} byline />}
    </div>
  );
}
