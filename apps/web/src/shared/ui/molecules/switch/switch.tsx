import { useId } from 'react';
import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import { Icon } from '../../atoms/icon/icon';
import styles from './switch.module.css';

interface SwitchProps {
  /** The id in the catalog of its visible label, which is also its accessible name (D-SWITCHNAME). */
  labelId: MessageId;
  /** The id of the help text under the label, which describes it. */
  helpId?: MessageId;
  /** Whether it is on. Off unless the page turns it on. */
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
 * A switch of G2, such as «Racha en riesgo» in Perfil › Tu racha (G2 § 0.2 and § 5, the board's
 * `.switch` and `.swt`), with its label and its help text beside it. Its name is the visible label
 * and the help text describes it (D-SWITCHNAME). On, its thumb moves to the end and the track shows
 * Lucide's `check` (D-CHECK); off, the thumb is at the start with no icon (D-SWITCHOFF), so the state
 * never depends on color.
 */
export function Switch({
  labelId,
  helpId,
  checked = false,
  onChange,
  inactive = false,
}: SwitchProps) {
  const intl = useIntl();
  const id = useId();
  const labelTextId = `${id}-label`;
  const helpTextId = `${id}-help`;

  return (
    <div className={[styles.row, inactive ? styles.inactive : undefined].filter(Boolean).join(' ')}>
      <span className={styles.texts}>
        <span id={labelTextId} className={styles.label}>
          {intl.formatMessage({ id: labelId })}
        </span>
        {helpId !== undefined && (
          <span id={helpTextId} className={styles.help}>
            {intl.formatMessage({ id: helpId })}
          </span>
        )}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelTextId}
        aria-describedby={helpId === undefined ? undefined : helpTextId}
        aria-disabled={inactive || undefined}
        className={styles.switch}
        onClick={inactive ? undefined : () => onChange?.(!checked)}
      >
        <span className={styles.track} aria-hidden="true">
          {checked && (
            <span className={styles.check}>
              <Icon name="check" />
            </span>
          )}
          <span className={styles.thumb} />
        </span>
      </button>
    </div>
  );
}
