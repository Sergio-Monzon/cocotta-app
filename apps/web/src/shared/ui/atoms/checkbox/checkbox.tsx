import { useId } from 'react';
import { useIntl } from 'react-intl';

import { CodedError } from '../../../errors/coded-error';
import { CODES } from '../../../errors/codes';
import type { MessageId } from '../../../i18n/message-ids';
import { Icon } from '../icon/icon';
import styles from './checkbox.module.css';

/**
 * Its state comes from the page with `onChange`, which tells the page what each press asks for, or
 * not at all: a `checked` without `onChange` could never change.
 */
type StateProps =
  | {
      /**
       * Whether it is checked. Never by default: G2 never draws it checked in advance, as the express
       * request of the order asks (G2 § 2, Legal C-1).
       */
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
  /** The id in the catalog of its text, which is also its accessible name. */
  labelId: MessageId;
  /** The values of its ICU message. */
  values?: Record<string, string | number>;
  /**
   * Looks inactive and says so, but keeps the focus and does not change when pressed, like every
   * focusable inactive control of G2 (D-INACTIVE).
   */
  inactive?: boolean;
  /** The id in the catalog of a line under its text that explains it and describes it. */
  helpId?: MessageId;
  /** The id of the text of the page that says what is wrong with it, while something is. */
  errorTextId?: string | undefined;
}

export type CheckboxProps = CommonProps & StateProps;

/**
 * The mistake that `StateProps` refuses, for props that arrive untyped, such as from a control of
 * Storybook or from data: so they are read here as loosely as such a caller can send them.
 */
function checkStateProps({ checked, onChange }: { checked?: boolean; onChange?: unknown }): void {
  if (checked !== undefined && onChange === undefined) {
    throw new CodedError(CODES.CHECKBOX_CHECKED_WITHOUT_ON_CHANGE);
  }
}

/**
 * A checkbox of G2, such as «Quiero empezar a usar Premium ya…» right above the button of the order
 * (G2 § 0.2 and § 2, the board's `.cbx`). The whole row, its box and its text, is one button with the
 * role of a checkbox, so it is the touch area and its text is its name. Checked, its box shows
 * Lucide's `check` (D-CHECK), so the state never depends on color. Given `checked` with no
 * `onChange`, which can only arrive untyped, it throws `CHECKBOX_CHECKED_WITHOUT_ON_CHANGE`.
 */
export function Checkbox({
  labelId,
  values,
  helpId,
  checked,
  onChange,
  inactive = false,
  errorTextId,
}: CheckboxProps) {
  const intl = useIntl();
  checkStateProps({ checked, onChange });
  const helpTextId = useId();
  const describedBy = [helpId === undefined ? undefined : helpTextId, errorTextId].filter(Boolean);
  const isChecked = checked ?? false;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={isChecked}
      aria-disabled={inactive || undefined}
      aria-invalid={errorTextId === undefined ? undefined : true}
      aria-labelledby={helpId === undefined ? undefined : `${helpTextId}-label`}
      aria-describedby={describedBy.length === 0 ? undefined : describedBy.join(' ')}
      className={styles.checkbox}
      onClick={inactive ? undefined : () => onChange?.(!isChecked)}
    >
      <span className={styles.box} aria-hidden="true">
        {isChecked && <Icon name="check" />}
      </span>
      <span>
        <span id={helpId === undefined ? undefined : `${helpTextId}-label`}>
          {intl.formatMessage({ id: labelId }, values)}
        </span>
        {helpId !== undefined && (
          <span id={helpTextId} className={styles.help}>
            {intl.formatMessage({ id: helpId })}
          </span>
        )}
      </span>
    </button>
  );
}
