import type { PublicProfileResponse } from '@cocotta/contracts';
import type { ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

import { Avatar } from '../../shared/ui/atoms/avatar/avatar';
import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import styles from './profile-view.module.css';
import { RecipePagesView } from './recipe-pages-view';
import type { RecipePages } from './use-recipe-pages';

interface ProfileViewProps {
  profile: PublicProfileResponse;
  /** Their public collections, if any. */
  collections?: ReactNode;
  /** The recipes that the person published. */
  children: ReactNode;
}

/**
 * The public profile of an alias (u1 and c10 of M4): its initial, the alias, its collections and its
 * recipes. Whoever only has collections has a profile too (ADR-0019 § 4). No followers.
 */
export function ProfileView({
  profile: { alias, recipeCount },
  collections,
  children,
}: ProfileViewProps) {
  return (
    <div className={styles.screen}>
      <div className={styles.person}>
        <Avatar alias={alias} large />
        <div className={styles.about}>
          <ScreenTitle>
            <FormattedMessage id="perfil.alias" values={{ alias }} />
          </ScreenTitle>
          <p className={styles.lead}>
            <FormattedMessage id="perfil.recetas.cuantas" values={{ n: recipeCount }} />
          </p>
        </div>
      </div>
      {collections}
      {recipeCount > 0 && (
        <section className={styles.section}>
          <h2 className={styles.heading}>
            <FormattedMessage id="perfil.recetas" />
          </h2>
          {children}
        </section>
      )}
    </div>
  );
}

/** While the profile arrives, or when it could not: only its live region, so that it is announced. */
export function ProfileWaitingView({ pages }: { pages: RecipePages }) {
  return (
    <div className={styles.screen}>
      <RecipePagesView pages={pages} byline={false} />
    </div>
  );
}

/**
 * What takes the place of a profile that is not there (u2 of M4). It says the same of an alias that never
 * was, of a deleted account, of one that changed its alias and of one that published nothing.
 */
export function ProfileUnavailableView() {
  return (
    <div className={styles.screen}>
      <ScreenTitle>
        <FormattedMessage id="perfil.no_disponible.titulo" />
      </ScreenTitle>
      <p className={styles.lead}>
        <FormattedMessage id="perfil.no_disponible.texto" />
      </p>
      <ButtonLink href="/" labelId="receta.no_disponible.accion" size="detail" />
    </div>
  );
}
