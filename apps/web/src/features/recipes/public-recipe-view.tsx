import type { Avatar as Image, PublicRecipeResponse } from '@cocotta/contracts';
import type { ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

import { AllergenTag } from '../../shared/ui/atoms/allergen-tag/allergen-tag';
import { Avatar } from '../../shared/ui/atoms/avatar/avatar';
import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { Link } from '../../shared/ui/atoms/link/link';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { CHECK_RECIPE_STATE, signInHref } from '../sign-in/return-path';
import styles from './public-recipe-view.module.css';
import { RecipeReading } from './recipe-reading';
import { FROM_CARD_STATE, profileHref } from './recipe-routes';
import screen from './recipe-view.module.css';

/**
 * The page of a recipe that someone published, for anyone (r1 and r3 of M4): the usual one, without what
 * only its author does, and with who published it.
 */
export function PublicRecipeView({
  recipe,
  collections,
  mark,
}: {
  recipe: PublicRecipeResponse;
  /** Keeping it in the collections of whoever reads it, or the way to sign in for it. */
  collections?: ReactNode;
  /** Marking it as cooked, or the way to sign in for it. */
  mark?: ReactNode;
}) {
  return (
    <div className={screen.screen}>
      <RecipeReading
        recipe={recipe}
        nothingDeclared={<AllergenTag kind="none" />}
        actions={collections}
        mark={mark}
      >
        <Author alias={recipe.alias} avatar={recipe.avatar} />
      </RecipeReading>
    </div>
  );
}

/**
 * Who published a recipe, with the way to their profile. The account of who published it may be deleted:
 * the recipe stays, and says so instead of a name (D-KEEPPHOTOS).
 */
function Author({ alias, avatar }: { alias: string | null; avatar: Image | null }) {
  if (alias === null) {
    return (
      <p className={screen.lead}>
        <FormattedMessage id="receta.autor.eliminado" />
      </p>
    );
  }
  return (
    <div className={styles.author}>
      <Avatar alias={alias} avatar={avatar ?? { kind: 'initial' }} />
      <Link
        href={profileHref(alias)}
        labelId="perfil.alias"
        values={{ alias }}
        state={FROM_CARD_STATE}
      />
    </div>
  );
}

/**
 * What takes the place of a recipe that nobody can see (r2 of M4): a private one, a deleted one and one
 * that never was say the same, so that nobody learns which of the three it is (ADR-0018).
 * Without a session it may be the person's own private one, so with `signInFor`, the address to come back
 * to, it offers signing in first. It never says that it is there: only what to do if it is theirs.
 */
export function RecipeUnavailableView({ signInFor }: { signInFor?: string | undefined }) {
  return (
    <div className={[screen.screen, screen.group].join(' ')}>
      <ScreenTitle>
        <FormattedMessage id="receta.no_disponible.titulo" />
      </ScreenTitle>
      <p className={screen.lead}>
        <FormattedMessage
          id={
            signInFor === undefined
              ? 'receta.no_disponible.texto'
              : 'receta.no_disponible.texto.sin_sesion'
          }
        />
      </p>
      {signInFor !== undefined && (
        <ButtonLink
          href={signInHref(signInFor)}
          labelId="sesion.iniciar.boton"
          size="detail"
          state={CHECK_RECIPE_STATE}
        />
      )}
      <ButtonLink
        href="/"
        labelId="receta.no_disponible.accion"
        variant={signInFor === undefined ? 'primary' : 'secondary'}
        size="detail"
      />
    </div>
  );
}
