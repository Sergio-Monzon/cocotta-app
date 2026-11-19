import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import { Icon } from '../icon/icon';
import styles from './checkbox.module.css';

interface CheckboxProps {
  /** The id in the catalog of its text, which is also its accessible name. */
  labelId: MessageId;
  /** The values of its ICU message. */
  values?: Record<string, string | number>;
  /**
   * Whether it is checked. Never by default: G2 never draws it checked in advance, as the express
   * request of the order asks (G2 § 2, Legal C-1).
   */
  checked?: boolean;
  /** Receives the state that a press asks for. The page decides, and passes it back as `checked`. */
  onChange?: (checked: boolean) => void;
  /**
   * Looks inactive and says so, but keeps the focus and does not change when pressed, like every
   * focusable inactive control of G2 (D-INACTIVE).
   */
  inactive?: boolean;
}

/**
 * A checkbox of G2, such as «Quiero empezar a usar Premium ya…» right above the button of the order
 * (G2 § 0.2 and § 2, the board's `.cbx`). The whole row, its box and its text, is one button with the
 * role of a checkbox, so it is the touch area and its text is its name. Checked, its box shows
 * Lucide's `check` (D-CHECK), so the state never depends on color.
 */
export function Checkbox({
  labelId,
  values,
  checked = false,
  onChange,
  inactive = false,
}: CheckboxProps) {
  const intl = useIntl();
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-disabled={inactive || undefined}
      className={styles.checkbox}
      onClick={inactive ? undefined : () => onChange?.(!checked)}
    >
      <span className={styles.box} aria-hidden="true">
        {checked && <Icon name="check" />}
      </span>
      <span>{intl.formatMessage({ id: labelId }, values)}</span>
    </button>
  );
}
