import { useId } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { Link } from '../../shared/ui/atoms/link/link';
import { ViewTabs } from '../../shared/ui/molecules/view-tabs/view-tabs';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { PublicCollectionRows } from '../collections/public-collection-rows';
import type { CollectionPages } from '../collections/use-collection-pages';
import { SIGN_IN_PATH } from '../sign-in/return-path';
import styles from './home-view.module.css';
import { MorePagesView, type MorePagesTexts } from './more-pages-view';
import { RecipePagesView } from './recipe-pages-view';
import {
  EXPLORE_COLLECTIONS_PATH,
  EXPLORE_QUICK_PATH,
  FROM_CARD_STATE,
  RECIPES_PATH,
} from './recipe-routes';
import type { MorePages } from './use-pages';
import type { RecipePages } from './use-recipe-pages';
import { ViewPanel } from './view-panel';

/** What the lists of recipes of Explorar say. */
export const HOME_RECIPES_TEXTS: MorePagesTexts = {
  loadingId: 'explorar.cargando',
  errorId: 'explorar.error',
  moreNameId: 'explorar.recetas.mas',
};

const COLLECTIONS_TEXTS: MorePagesTexts = {
  loadingId: 'explorar.colecciones.cargando',
  errorId: 'explorar.colecciones.error',
  moreNameId: 'explorar.colecciones.mas',
};

const HOME_PATH = '/';

interface HomeViewProps {
  /** How bringing the page goes, until it is all here. */
  waiting?: MorePages | undefined;
  recipes: RecipePages;
  collections: CollectionPages;
  /** Whether the address is the one of «Colecciones». */
  inCollections: boolean;
  /** Whether the quick recipes have a link above the others. */
  offersQuick: boolean;
  signedIn: boolean;
}

/**
 * The home page, Explorar: what others published, in two tabs, «Recetas» and «Colecciones»
 * (D-EXPLORETABS). Without collections there are no tabs. Its title is there from the start, and is the
 * same one when the recipes arrive, so that it does not lose the focus.
 */
export function HomeView({ waiting, signedIn, ...views }: HomeViewProps) {
  const intl = useIntl();
  const { recipes, collections, inCollections } = views;
  const both =
    waiting === undefined && recipes.recipes.length > 0 && collections.collections.length > 0;
  const showsCollections = both && inCollections;
  return (
    <div className={styles.screen}>
      <div className={styles.title}>
        <ScreenTitle
          home
          tabName={
            showsCollections ? intl.formatMessage({ id: 'explorar.colecciones' }) : undefined
          }
        >
          <FormattedMessage id="app.name" />
        </ScreenTitle>
      </div>
      {waiting !== undefined ? (
        <RecipePagesView pages={{ recipes: [], ...waiting }} byline />
      ) : recipes.recipes.length === 0 ? (
        <NothingYet signedIn={signedIn} />
      ) : (
        <Views {...views} both={both} showsCollections={showsCollections} />
      )}
    </div>
  );
}

interface ViewsProps extends Pick<HomeViewProps, 'recipes' | 'collections' | 'offersQuick'> {
  both: boolean;
  showsCollections: boolean;
}

function Views({ recipes, collections, offersQuick, both, showsCollections }: ViewsProps) {
  const intl = useIntl();
  const titleId = useId();
  return (
    <div className={styles.views}>
      {both && (
        <ViewTabs
          name={intl.formatMessage({ id: 'nav.explorar' })}
          views={[
            { href: HOME_PATH, labelId: 'explorar.recetas' },
            { href: EXPLORE_COLLECTIONS_PATH, labelId: 'explorar.colecciones' },
          ]}
          current={showsCollections ? EXPLORE_COLLECTIONS_PATH : HOME_PATH}
          backToFirst
        />
      )}
      <ViewPanel
        second={showsCollections}
        titleId={titleId}
        title={
          <FormattedMessage id={showsCollections ? 'explorar.colecciones' : 'explorar.recetas'} />
        }
      >
        {showsCollections ? (
          <div className={styles.pages}>
            <PublicCollectionRows
              collections={collections.collections}
              shown={collections.collections.length}
              titleId={titleId}
            />
            <MorePagesView more={collections} texts={COLLECTIONS_TEXTS} />
          </div>
        ) : (
          <>
            {offersQuick && (
              <div className={styles.quick}>
                <Link
                  href={EXPLORE_QUICK_PATH}
                  labelId="explorar.rapidas"
                  state={FROM_CARD_STATE}
                />
              </div>
            )}
            <RecipePagesView pages={recipes} byline texts={HOME_RECIPES_TEXTS} />
          </>
        )}
      </ViewPanel>
    </div>
  );
}

/** h3: nobody has published anything yet. */
function NothingYet({ signedIn }: Pick<HomeViewProps, 'signedIn'>) {
  return (
    <div className={styles.empty}>
      <h2 className={styles.heading}>
        <FormattedMessage id="explorar.vacia.titulo" />
      </h2>
      <p className={styles.lead}>
        <FormattedMessage id="explorar.vacia.texto" />
      </p>
      {signedIn ? (
        <ButtonLink href={RECIPES_PATH} labelId="receta.no_encontrada.accion" size="detail" />
      ) : (
        <ButtonLink href={SIGN_IN_PATH} labelId="sesion.iniciar.boton" size="detail" />
      )}
    </div>
  );
}
