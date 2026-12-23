import { allergenReasons } from '@cocotta/domain';
import { FormattedMessage, useIntl } from 'react-intl';

import { allergenNameId } from '../../shared/ui/atoms/allergen-tag/allergen-tag';
import { Icon } from '../../shared/ui/atoms/icon/icon';
import styles from './allergen-doubts.module.css';
import type { Allergen } from './recipe-draft';

/** What the list knows about an ingredient of a recipe. */
interface KnownIngredient {
  readonly linked: boolean;
  readonly contains: readonly Allergen[];
  readonly mayContain: readonly Allergen[];
}

/**
 * How many ingredients the list does not have, so that nobody can confirm their allergens
 * (D-ALLERGENDOUBT). What the person marks takes none of them away: it adds what they know. The ones that
 * have an allergen or not depending on their brand are not here: that is of the product that each person
 * buys, and it never counts against the recipe (D-INGLABEL).
 */
export function unconfirmed(ingredients: readonly KnownIngredient[]): number {
  return ingredients.filter(({ linked }) => !linked).length;
}

/** Which ingredients have each allergen because the author says so, and not the list (D-INGALLERGENS). */
export function toldReasons(
  ingredients: readonly { readonly name: string; readonly addedAllergens: readonly Allergen[] }[],
) {
  return allergenReasons(
    ingredients.map(({ name, addedAllergens }) => ({ name, contains: addedAllergens })),
  );
}

interface DoubtsSummaryProps {
  ingredients: readonly KnownIngredient[];
  /** Whether the recipe declares any allergen, so that there can be «más». */
  declared: boolean;
  /** The form announces it when an ingredient brings it. The page of a recipe never changes. */
  live?: boolean;
}

/**
 * The one line that goes with the allergens of a recipe while nobody can confirm some of them: without
 * it, «Contiene: leche» would read as everything that there is in it. It is one line however many the
 * ingredients are, and each of them says why in its own row.
 */
export function DoubtsSummary({ ingredients, declared, live = false }: DoubtsSummaryProps) {
  const n = unconfirmed(ingredients);
  return (
    // On the page before it says anything, or a screen reader would not hear it.
    <div role={live ? 'status' : undefined}>
      {n > 0 && (
        <p className={styles.summary}>
          <Icon name="triangle-alert" />
          <span>
            <FormattedMessage
              id="receta.alergenos.sin_confirmar"
              values={{
                n,
                declarados: declared ? 'si' : 'no',
                b: (chunks) => <strong>{chunks}</strong>,
              }}
            />
          </span>
        </p>
      )}
    </div>
  );
}

/**
 * What there is to know about the allergens of an ingredient, under it: that the list does not have it, or
 * that its label has to be read. Of the second it says all of them, also what another ingredient surely
 * has: whoever changes that one has to know that this one may have it too.
 */
export function IngredientNote({ linked, mayContain }: Omit<KnownIngredient, 'contains'>) {
  const intl = useIntl();
  if (linked && mayContain.length === 0) return null;
  return (
    <span className={styles.doubt}>
      <Icon name={linked ? 'tag' : 'unlink'} />
      <span>
        {linked ? (
          <FormattedMessage
            id="ingrediente.etiqueta"
            values={{
              lista: intl.formatList(
                mayContain.map((one) => intl.formatMessage({ id: allergenNameId(one) })),
                { type: 'disjunction' },
              ),
            }}
          />
        ) : (
          <FormattedMessage id="ingrediente.fuera_de_lista" />
        )}
      </span>
    </span>
  );
}
