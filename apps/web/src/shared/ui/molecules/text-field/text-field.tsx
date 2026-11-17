import { useId } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { CodedError } from '../../../errors/coded-error';
import { CODES } from '../../../errors/codes';
import type { MessageId } from '../../../i18n/message-ids';
import { Status } from '../status/status';
import styles from './text-field.module.css';

/**
 * The text that it holds comes in one of two ways. A page that keeps the text gives `value` and
 * `onChange`; one that only reads it at the end gives, at most, `defaultValue`. Never both: with both,
 * one of the two texts is lost, and a `value` without `onChange` could never change.
 */
type ValueProps =
  | {
      /** What it holds, for a page that keeps the text. */
      value: string;
      /** Receives the text after each change. */
      onChange: (value: string) => void;
      defaultValue?: never;
    }
  | {
      value?: never;
      /** What it starts with, for a page that only reads the text at the end. */
      defaultValue?: string;
      /** Receives the text after each change. */
      onChange?: (value: string) => void;
    };

interface CommonProps {
  /**
   * The id in the catalog of its label, which is always its accessible name (D-FIELDLABEL), also
   * when it is out of sight. The hint never is.
   */
  labelId: MessageId;
  /** Hides the label from sight, never from assistive technology, where the screen already says it. */
  labelHidden?: boolean;
  /** The id of a hint of what to write, shown while it is empty. */
  placeholderId?: MessageId;
  /** The id of the help text under it, which describes it. */
  helpId?: MessageId;
  /** The values of the help text, such as `{ max: 500 }` in `moderacion.reporte.detalles.ayuda`. */
  helpValues?: Record<string, string | number>;
  /**
   * The id of what is wrong with what was written. The field says that it is invalid, takes the
   * border of the error state and is described by the error, which a `Status` shows under it.
   */
  errorId?: MessageId;
  /**
   * Looks inactive and says so, but keeps the focus and cannot be written in, as G2 draws the field
   * of Chef AI with no recipes left (15e).
   */
  inactive?: boolean;
  name?: string;
  /**
   * The most characters that it takes, such as the 500 of the details of 14b, which its help text
   * says. The browser stops there, so the limit cannot be passed and needs no error (D-FIELDLIMIT).
   */
  maxLength?: number;
}

export type TextFieldProps = CommonProps & ValueProps;

/**
 * The two mistakes that `ValueProps` refuses, for props that arrive untyped, such as from a control
 * of Storybook or from data: so they are read here as loosely as such a caller can send them.
 */
function checkValueProps({
  value,
  defaultValue,
  onChange,
}: {
  value?: string;
  defaultValue?: string;
  onChange?: unknown;
}): void {
  if (value === undefined) return;
  if (defaultValue !== undefined) throw new CodedError(CODES.TEXT_FIELD_VALUE_AND_DEFAULT_VALUE);
  if (onChange === undefined) throw new CodedError(CODES.TEXT_FIELD_VALUE_WITHOUT_ON_CHANGE);
}

/**
 * A text field of G2 of one line, with its label from the catalog, its help text and its error
 * (G2 § 1 and annex B, the board's `.field`; the PO's decisions of 17/11/2026). Its height comes from
 * its content: the line of `body`, its padding and its border. The field of several lines waits for
 * its first screen, the report sheet (14b). The error is mounted from the start, as a `Status` with
 * no message, so that a screen reader announces it when it arrives (G2 § 0.5). Given its text in
 * both ways at once, which can only arrive untyped, it throws `TEXT_FIELD_VALUE_AND_DEFAULT_VALUE`
 * or `TEXT_FIELD_VALUE_WITHOUT_ON_CHANGE`.
 */
export function TextField({
  labelId,
  labelHidden = false,
  placeholderId,
  helpId,
  helpValues,
  errorId,
  inactive = false,
  name,
  maxLength,
  value,
  defaultValue,
  onChange,
}: TextFieldProps) {
  const intl = useIntl();
  const id = useId();
  checkValueProps({ value, defaultValue, onChange });
  const inputId = `${id}-input`;
  const helpTextId = `${id}-help`;
  const errorTextId = `${id}-error`;
  // The help text and then the error, in the order that they are read on the screen.
  const describedBy = [
    helpId === undefined ? undefined : helpTextId,
    errorId === undefined ? undefined : errorTextId,
  ].filter(Boolean);

  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={labelHidden ? styles.hiddenLabel : styles.label}>
        {intl.formatMessage({ id: labelId })}
      </label>
      <input
        id={inputId}
        type="text"
        className={styles.input}
        name={name}
        maxLength={maxLength}
        value={value}
        defaultValue={defaultValue}
        placeholder={
          placeholderId === undefined ? undefined : intl.formatMessage({ id: placeholderId })
        }
        readOnly={inactive}
        aria-disabled={inactive || undefined}
        aria-invalid={errorId === undefined ? undefined : true}
        aria-describedby={describedBy.length === 0 ? undefined : describedBy.join(' ')}
        onChange={(event) => onChange?.(event.target.value)}
      />
      {helpId !== undefined && (
        <p id={helpTextId} className={styles.help}>
          {intl.formatMessage({ id: helpId }, helpValues)}
        </p>
      )}
      <div className={errorId === undefined ? undefined : styles.error}>
        <Status tone="error" id={errorTextId}>
          {errorId !== undefined && <FormattedMessage id={errorId} />}
        </Status>
      </div>
    </div>
  );
}
