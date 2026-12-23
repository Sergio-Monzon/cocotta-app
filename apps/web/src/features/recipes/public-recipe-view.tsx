import type { PublicRecipeResponse } from '@cocotta/contracts';
import { FormattedMessage } from 'react-intl';

import { AllergenTag } from '../../shared/ui/atoms/allergen-tag/allergen-tag';
import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { Link } from '../../shared/ui/atoms/link/link';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import styles from './public-recipe-view.module.css';
import { RecipeReading } from './recipe-reading';
import { profileHref } from './recipe-routes';
import screen from './recipe-view.module.css';

/**
 * The page of a recipe that someone published, for anyone (r1 and r3 of M4): the usual one, without what
 * only its author does, and with who published it.
 */
export function PublicRecipeView({ recipe }: { recipe: PublicRecipeResponse }) {
  return (
    <div className={screen.screen}>
      <RecipeReading recipe={recipe} nothingDeclared={<AllergenTag kind="none" />}>
        <Author alias={recipe.alias} />
      </RecipeReading>
    </div>
  );
}

/**
 * Who published a recipe, with the way to their profile. The account of who published it may be deleted:
 * the recipe stays, and says so instead of a name (D-KEEPPHOTOS).
 */
function Author({ alias }: { alias: string | null }) {
  if (alias === null) {
    return (
      <p className={screen.lead}>
        <FormattedMessage id="receta.autor.eliminado" />
      </p>
    );
  }
  return (
    <div className={styles.author}>
      {/* The initial of the alias beside it, so there is nothing in it to be heard (D-AVATAR). */}
      <span aria-hidden="true" className={styles.avatar}>
        {alias.charAt(0).toUpperCase()}
      </span>
      <Link href={profileHref(alias)} labelId="perfil.alias" values={{ alias }} />
    </div>
  );
}

/**
 * What takes the place of a recipe that nobody can see (r2 of M4): a private one, a deleted one and one
 * that never was say the same, so that nobody learns which of the three it is (ADR-0018).
 */
export function RecipeUnavailableView() {
  return (
    <div className={[screen.screen, screen.group].join(' ')}>
      <ScreenTitle>
        <FormattedMessage id="receta.no_disponible.titulo" />
      </ScreenTitle>
      <p className={screen.lead}>
        <FormattedMessage id="receta.no_disponible.texto" />
      </p>
      <ButtonLink href="/" labelId="receta.no_disponible.accion" size="detail" />
    </div>
  );
}
