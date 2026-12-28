import { ALLERGENS } from '@cocotta/domain';
import { FormattedMessage, useIntl, type IntlShape } from 'react-intl';

import { allergenNameId } from '../../shared/ui/atoms/allergen-tag/allergen-tag';
import { LinkButton } from '../../shared/ui/atoms/link-button/link-button';
import fieldStyles from '../../shared/ui/molecules/text-field/text-field.module.css';
import type { Allergen, DraftIngredient } from './recipe-draft';
import styles from './told-allergens.module.css';

const listOf = (intl: IntlShape, allergens: readonly Allergen[]) =>
  intl.formatList(
    allergens.map((one) => intl.formatMessage({ id: allergenNameId(one) })),
    { type: 'conjunction' },
  );

/**
 * Whether the person can say which allergens an ingredient has: only of one that the list does not know,
 * or of one that the list learned later, to put right what they said (ADR-0018 § 3).
 */
export const asksForAllergens = ({ linked, addedAllergens }: DraftIngredient) =>
  !linked || addedAllergens.length > 0;

interface ToldAllergensProps {
  ingredient: DraftIngredient;
  /** Opens the sheet where the person says them. */
  onTell: (ingredient: DraftIngredient) => void;
  /** Also says that nobody knows them, while the person has said none: the review does. */
  unsaid?: boolean;
}

/** What the person says of the allergens of an ingredient, under it, and what changes it (i1 of M4). */
export function ToldAllergens({ ingredient, onTell, unsaid = false }: ToldAllergensProps) {
  const intl = useIntl();
  const { name, addedAllergens } = ingredient;
  const told = addedAllergens.length > 0;
  return (
    <>
      {(told || unsaid) && (
        <p className={styles.told}>
          {told ? (
            <FormattedMessage
              id="ingrediente.alergenos.segun_tu"
              values={{ lista: listOf(intl, addedAllergens) }}
            />
          ) : (
            <FormattedMessage id="ingrediente.alergenos.sin_indicar" />
          )}
        </p>
      )}
      {asksForAllergens(ingredient) && (
        <div className={styles.link}>
          <LinkButton
            labelId="ingrediente.alergenos.indicar"
            nameId="ingrediente.alergenos.indicar.a11y"
            values={{ modo: told ? 'cambiar' : 'indicar', ingrediente: name }}
            onClick={() => {
              onTell(ingredient);
            }}
          />
        </div>
      )}
    </>
  );
}

/**
 * What the last ingredient that the person changed has now, also what Cocotta knows, for who does not
 * see its row: it changes far from the button that has the focus.
 */
export function AllergensAnnouncement({ ingredient }: { ingredient: DraftIngredient | undefined }) {
  const intl = useIntl();
  const has = ALLERGENS.filter(
    (one) => ingredient?.contains.includes(one) || ingredient?.addedAllergens.includes(one),
  );
  return (
    <p role="status" className={fieldStyles.hiddenLabel}>
      {ingredient !== undefined && (
        <FormattedMessage
          id="ingrediente.alergenos.anuncio"
          values={{
            ingrediente: ingredient.name,
            lista:
              has.length > 0
                ? listOf(intl, has)
                : intl.formatMessage({
                    id: ingredient.linked
                      ? 'receta.alergenos.ninguno'
                      : 'ingrediente.alergenos.sin_indicar',
                  }),
          }}
        />
      )}
    </p>
  );
}
