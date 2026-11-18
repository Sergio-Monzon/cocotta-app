import { useId } from 'react';
import { useIntl } from 'react-intl';

import { CodedError } from '../../../errors/coded-error';
import { CODES } from '../../../errors/codes';
import type { MessageId } from '../../../i18n/message-ids';
import { Icon } from '../../atoms/icon/icon';
import styles from './switch.module.css';

/**
 * Its state comes from the page with `onChange`, which tells the page what each press asks for, or
 * not at all: a `checked` without `onChange` could never change.
 */
type StateProps =
  | {
      /** Whether it is on. Off unless the page turns it on. */
      checked: boolean;
      /** Receives the state that a press asks for. The page decides, and passes it back as `checked`. */
      onChange: (checked: boolean) => void;
    }
  | {
      checked?: never;
      /** Receives the state that a press asks for. */
      onChange?: (checked: boolean) => void;
    };

interface CommonProps {
  /** The id in the catalog of its visible label, which is also its accessible name (D-SWITCHNAME). */
  labelId: MessageId;
  /** The id of the help text under the label, which describes it. */
  helpId?: MessageId;
  /**
   * Looks inactive and says so, but keeps the focus and does not change when pressed, like every
   * focusable inactive control of G2 (D-INACTIVE).
   */
  inactive?: boolean;
}

export type SwitchProps = CommonProps & StateProps;

/**
 * The mistake that `StateProps` refuses, for props that arrive untyped, such as from a control of
 * Storybook or from data: so they are read here as loosely as such a caller can send them.
 */
function checkStateProps({ checked, onChange }: { checked?: boolean; onChange?: unknown }): void {
  if (checked !== undefined && onChange === undefined) {
    throw new CodedError(CODES.SWITCH_CHECKED_WITHOUT_ON_CHANGE);
  }
}

/**
 * A switch of G2, such as «Racha en riesgo» in Perfil › Tu racha (G2 § 0.2 and § 5, the board's
 * `.switch` and `.swt`), with its label and its help text beside it. Its name is the visible label
 * and the help text describes it (D-SWITCHNAME). On, its thumb moves to the end and the track shows
 * Lucide's `check` (D-CHECK); off, the thumb is at the start with no icon (D-SWITCHOFF), so the state
 * never depends on color. Given `checked` with no `onChange`, which can only arrive untyped, it
 * throws `SWITCH_CHECKED_WITHOUT_ON_CHANGE`.
 */
export function Switch({ labelId, helpId, checked, onChange, inactive = false }: SwitchProps) {
  const intl = useIntl();
  const id = useId();
  checkStateProps({ checked, onChange });
  const isOn = checked ?? false;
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
        aria-checked={isOn}
        aria-labelledby={labelTextId}
        aria-describedby={helpId === undefined ? undefined : helpTextId}
        aria-disabled={inactive || undefined}
        className={styles.switch}
        onClick={inactive ? undefined : () => onChange?.(!isOn)}
      >
        <span className={styles.track} aria-hidden="true">
          {isOn && (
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
