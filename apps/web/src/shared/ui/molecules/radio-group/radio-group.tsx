import { useId } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { CodedError } from '../../../errors/coded-error';
import { CODES } from '../../../errors/codes';
import type { MessageId } from '../../../i18n/message-ids';
import { Status } from '../status/status';
import styles from './radio-group.module.css';

/** One option of the group: its value for the page, and its text from the catalog. */
export interface RadioOption<Value extends string | number> {
  /** What the page receives when it is chosen, such as `more` or 1.5. */
  value: Value;
  /** The id of its text in the catalog, which is also its accessible name. */
  labelId: MessageId;
  /** The values of its ICU message, such as `{ o: 'mas' }` or `{ escala: 1.5 }`. */
  labelValues?: Record<string, string | number>;
  /** The id of a line under its text that explains it, such as what «Fácil» means (rc8 of § 16). */
  helpId?: MessageId;
}

interface RadioGroupProps<Value extends string | number> {
  /** The id in the catalog of its legend, which names the group. */
  legendId: MessageId;
  /** The id of the help line under the legend, which describes the group. */
  helpId?: MessageId | undefined;
  /**
   * The id of what is wrong, such as that the page needs one chosen. It describes the group: no option
   * of it is wrong.
   */
  errorId?: MessageId | undefined;
  /** The options, in the order in which G2 gives them. */
  options: readonly RadioOption<Value>[];
  /** The value of the chosen option, which the page keeps; `undefined` while there is none. */
  value: Value | undefined;
  /** Receives the value of the option that a press or an arrow key chooses. */
  onChange: (value: Value) => void;
  /** Puts the options in as many columns as fit, for short ones, such as the times of a search. */
  columns?: boolean | undefined;
}

/**
 * A group of radios of G2 § 14 (D-ACCSHEET), as the motives of 14b: a `fieldset` named by its
 * `legend` and described by its help line, with a row of `size.touch.min` or more per option. The
 * radios are native, so the browser gives what a radio group does: the Tab key stops once, on the
 * chosen one, the arrows move and choose, round the ends, and Space chooses the one with the focus.
 * The chosen one has a ring in the brand and a dot, so it never depends on color. With no options
 * it throws `RADIO_GROUP_EMPTY`, and with one whose text the catalog leaves empty,
 * `RADIO_GROUP_OPTION_UNNAMED`.
 */
export function RadioGroup<Value extends string | number>({
  legendId,
  helpId,
  errorId,
  options,
  value,
  onChange,
  columns = false,
}: RadioGroupProps<Value>) {
  const intl = useIntl();
  const id = useId();
  if (options.length === 0) throw new CodedError(CODES.RADIO_GROUP_EMPTY);
  const texts = options.map((option) => {
    const text = intl.formatMessage({ id: option.labelId }, option.labelValues);
    // A `select` of the catalog gives no text for a value that it does not know (`other {}`).
    if (text.trim() === '') throw new CodedError(CODES.RADIO_GROUP_OPTION_UNNAMED);
    return text;
  });
  const helpTextId = `${id}-help`;
  const errorTextId = `${id}-error`;
  const describedBy = [
    helpId === undefined ? undefined : helpTextId,
    errorId === undefined ? undefined : errorTextId,
  ].filter((one) => one !== undefined);

  return (
    <fieldset
      className={styles.group}
      aria-describedby={describedBy.length === 0 ? undefined : describedBy.join(' ')}
    >
      <legend className={styles.legend}>{intl.formatMessage({ id: legendId })}</legend>
      {helpId !== undefined && (
        <p id={helpTextId} className={styles.help}>
          {intl.formatMessage({ id: helpId })}
        </p>
      )}
      <div className={[styles.options, columns && styles.columns].filter(Boolean).join(' ')}>
        {options.map((option, index) => (
          <label key={String(option.value)} className={styles.option}>
            <input
              type="radio"
              name={id}
              value={String(option.value)}
              checked={option.value === value}
              className={styles.radio}
              aria-labelledby={`${id}-${String(index)}`}
              aria-describedby={
                option.helpId === undefined ? undefined : `${id}-${String(index)}-help`
              }
              onChange={() => {
                onChange(option.value);
              }}
            />
            <span>
              <span id={`${id}-${String(index)}`}>{texts[index]}</span>
              {option.helpId !== undefined && (
                <span id={`${id}-${String(index)}-help`} className={styles.optionHelp}>
                  {intl.formatMessage({ id: option.helpId })}
                </span>
              )}
            </span>
          </label>
        ))}
      </div>
      <div className={errorId === undefined ? undefined : styles.error}>
        <Status tone="error" id={errorTextId}>
          {errorId !== undefined && <FormattedMessage id={errorId} />}
        </Status>
      </div>
    </fieldset>
  );
}
