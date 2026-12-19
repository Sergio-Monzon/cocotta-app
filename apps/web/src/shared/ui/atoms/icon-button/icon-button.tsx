import type { Ref } from 'react';

import type { MessageId } from '../../../i18n/message-ids';
import { Icon, type IconName } from '../icon/icon';
import styles from './icon-button.module.css';

interface IconButtonProps {
  /** Its icon, such as Lucide's `x` for «Cerrar» or `accessibility` for «Accesibilidad». */
  name: IconName;
  /** The id in the catalog of its accessible name: it has no visible text. */
  labelId: MessageId;
  /** The values of its name, such as `{ n: 2 }` in `receta.form.paso.subir.a11y`. */
  values?: Record<string, string | number>;
  onClick: () => void;
  /** Its element, for a page that gives it the focus back, such as when a sheet that it opened closes. */
  ref?: Ref<HTMLButtonElement>;
}

/**
 * A header icon button of G2 § 0.2 (the board's `.ib`): «Volver», «Cerrar», the close button of the
 * sheet and «Accesibilidad» (D-HEADERICON and D-ACCENTRY). A round button of 44 × 44 at least, with
 * no visible text, named by its icon from the catalog, in `text.primary` and at `icon.size.md`. As
 * the neutral button, it keeps its color on hover and when pressed, and sinks 1 px when pressed
 * (D-HEADERICONSTATE).
 */
export function IconButton({ name, labelId, values, onClick, ref }: IconButtonProps) {
  return (
    <button ref={ref} type="button" className={styles.button} onClick={onClick}>
      <Icon name={name} labelId={labelId} values={values} />
    </button>
  );
}
