import { useId } from 'react';
import { FormattedMessage } from 'react-intl';

import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { Link } from '../../shared/ui/atoms/link/link';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { SIGN_IN_PATH } from '../sign-in/return-path';
import { EXPLORE_LISTS, QUICK_MINUTES, type HomeBlock } from './home-blocks';
import styles from './home-view.module.css';
import { RecipeCards } from './recipe-card';
import { RecipePagesView } from './recipe-pages-view';
import { FROM_CARD_STATE, RECIPES_PATH } from './recipe-routes';

interface HomeViewProps {
  /**
   * The blocks of recipes, or how bringing them goes. With no block, nobody has published anything yet.
   */
  blocks: readonly HomeBlock[] | 'loading' | 'failed';
  signedIn: boolean;
  /** Asks for the recipes again after a failure. */
  onRetry: () => void;
}

/**
 * The home page (h1 to h3 of M4): what others published, in one or two blocks (D-HOMEBLOCKS). Its title
 * and the way to one's own recipes are there from the start, and are the same ones when the recipes
 * arrive, so that neither loses the focus.
 */
export function HomeView({ blocks, signedIn, onRetry }: HomeViewProps) {
  return (
    <div className={styles.screen}>
      <div className={styles.title}>
        <ScreenTitle home>
          <FormattedMessage id="app.name" />
        </ScreenTitle>
      </div>
      {/* Until the tab bar comes, with the search of M4. With no recipes, the button below goes there. */}
      {signedIn && blocks.length > 0 && (
        <ButtonLink
          href={RECIPES_PATH}
          labelId="recetas.titulo"
          icon="book"
          variant="secondary"
          size="detail"
        />
      )}
      {typeof blocks === 'string' ? (
        <RecipePagesView pages={{ recipes: [], status: blocks, onRetry }} byline />
      ) : (
        blocks.map((block) => <Block key={block.list} {...block} />)
      )}
      {blocks.length === 0 && <NothingYet signedIn={signedIn} />}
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

function Block({ list, recipes, more }: HomeBlock) {
  const id = useId();
  const { titleId, moreId, href } = EXPLORE_LISTS[list];
  return (
    <section aria-labelledby={id} className={styles.block}>
      <div>
        <div className={styles.head}>
          <h2 id={id} className={styles.heading}>
            <FormattedMessage id={titleId} />
          </h2>
          {more && (
            <Link href={href} labelId="explorar.ver_mas" nameId={moreId} state={FROM_CARD_STATE} />
          )}
        </div>
        {list === 'quick' && <QuickNote />}
      </div>
      <RecipeCards recipes={recipes} byline />
    </section>
  );
}

/** What «Rápidas» means. */
export function QuickNote() {
  return (
    <p className={styles.note}>
      <FormattedMessage id="explorar.rapidas.ayuda" values={{ n: QUICK_MINUTES }} />
    </p>
  );
}
