import { useId } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import { Status } from '../status/status';
import fieldStyles from '../text-field/text-field.module.css';
import styles from './duration-field.module.css';

/** A time as it is written, in two fields. Nothing says yet that it is a number. */
export interface WrittenTime {
  readonly hours: string;
  readonly minutes: string;
}

interface DurationFieldProps {
  /** The id in the catalog of its question, which names the group. */
  legendId: MessageId;
  /** The id of the help text under the question, which describes both fields. */
  helpId: MessageId;
  value: WrittenTime;
  /** Receives the whole time after a change in either field. */
  onChange: (value: WrittenTime) => void;
  /** The id of what is wrong with the time. Both fields say that they are invalid, and it is said once. */
  errorId?: MessageId;
}

const PARTS = [
  { part: 'hours', labelId: 'receta.form.tiempo.horas' },
  { part: 'minutes', labelId: 'receta.form.tiempo.minutos' },
] as const satisfies readonly { part: keyof WrittenTime; labelId: MessageId }[];

/**
 * How long something takes, in hours and minutes, as one question (G2 § 16, rc8): a `fieldset` whose
 * legend is the question, with its help, two fields and one error for both. Its fields look as
 * `TextField` because they take its rules; they are not two of them, because each would have an error
 * of its own. Whoever uses it decides what counts: 90 in «Minutos» can be an hour and a half.
 *
 * The error is mounted from the start, as a `Status` with no message, so that a screen reader
 * announces it when it arrives (G2 § 0.5).
 */
export function DurationField({ legendId, helpId, value, onChange, errorId }: DurationFieldProps) {
  const intl = useIntl();
  const id = useId();
  const helpTextId = `${id}-help`;
  const errorTextId = `${id}-error`;
  const wrong = errorId !== undefined;
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>
        <FormattedMessage id={legendId} />
      </legend>
      <p id={helpTextId} className={fieldStyles.help}>
        <FormattedMessage id={helpId} />
      </p>
      <div className={styles.fields}>
        {PARTS.map(({ part, labelId }) => (
          <div key={part} className={fieldStyles.field}>
            <label htmlFor={`${id}-${part}`} className={fieldStyles.label}>
              {intl.formatMessage({ id: labelId })}
            </label>
            <div className={fieldStyles.control}>
              <input
                id={`${id}-${part}`}
                // As the `count` kind of `TextField`, for the same reasons.
                type="text"
                inputMode="numeric"
                autoComplete="off"
                className={fieldStyles.input}
                value={value[part]}
                aria-invalid={wrong || undefined}
                aria-describedby={wrong ? `${helpTextId} ${errorTextId}` : helpTextId}
                onChange={(event) => {
                  onChange({ ...value, [part]: event.target.value });
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className={wrong ? styles.error : undefined}>
        <Status tone="error" id={errorTextId}>
          {wrong && <FormattedMessage id={errorId} />}
        </Status>
      </div>
    </fieldset>
  );
}
