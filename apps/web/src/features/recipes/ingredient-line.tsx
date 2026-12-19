import type { RecipeResponse } from '@cocotta/contracts';
import { FormattedMessage, useIntl } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';

type Line = RecipeResponse['ingredients'][number];
type Unit = NonNullable<Line['unit']>;

/** The name of each unit in the catalog, which agrees with the quantity. */
const UNITS = {
  g: 'unidad.g',
  kg: 'unidad.kg',
  ml: 'unidad.ml',
  l: 'unidad.l',
  tablespoon: 'unidad.cucharada',
  teaspoon: 'unidad.cucharadita',
  cup: 'unidad.taza',
  unit: 'unidad.unidad',
  clove: 'unidad.diente',
  pinch: 'unidad.pizca',
  to_taste: 'unidad.al_gusto',
} as const satisfies Record<Unit, MessageId>;

/** The id in the catalog of the name of a unit, which takes the quantity in `n`. */
export function unitNameId(unit: Unit): MessageId {
  return UNITS[unit];
}

/**
 * An ingredient as a sentence, such as «100 g de harina de trigo», with its quantity in bold, so that
 * it is found at a glance while cooking (G2 § 16). The name is the one that the author chose.
 */
export function IngredientLine({ name, quantity, unit }: Pick<Line, 'name' | 'quantity' | 'unit'>) {
  const intl = useIntl();
  // `forma` chooses the sentence, and each one only reads the values that it names.
  const values = { forma: 'solo', ingrediente: name, cantidad: '', unidad: '' };
  if (unit === 'to_taste') values.forma = 'gusto';
  else if (quantity !== null) {
    values.forma = unit === null ? 'cantidad' : 'unidad';
    values.cantidad = intl.formatNumber(quantity);
    if (unit !== null) values.unidad = intl.formatMessage({ id: UNITS[unit] }, { n: quantity });
  }
  return (
    <FormattedMessage
      id="ingrediente.linea"
      values={{ ...values, b: (chunks) => <strong>{chunks}</strong> }}
    />
  );
}
