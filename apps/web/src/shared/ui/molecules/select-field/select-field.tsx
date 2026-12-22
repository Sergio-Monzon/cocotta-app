import { useId } from 'react';
import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import { Icon } from '../../atoms/icon/icon';
import fieldStyles from '../text-field/text-field.module.css';
import styles from './select-field.module.css';

interface SelectFieldProps<Value extends string> {
  /** The id in the catalog of its label, which is its accessible name. */
  labelId: MessageId;
  /** The options, in their order. One with an empty value stands for choosing none. */
  options: readonly {
    readonly value: Value;
    readonly labelId: MessageId;
    readonly labelValues?: Record<string, string | number>;
  }[];
  value: Value;
  onChange: (value: Value) => void;
}

/**
 * A field that chooses one of a few values, such as the unit of an ingredient (G2 § 16, rc11). It is
 * the native `<select>`, so each device opens its own list, with the look of `TextField`.
 */
export function SelectField<Value extends string>({
  labelId,
  options,
  value,
  onChange,
}: SelectFieldProps<Value>) {
  const intl = useIntl();
  const id = useId();
  return (
    <div className={fieldStyles.field}>
      <label htmlFor={id} className={fieldStyles.label}>
        {intl.formatMessage({ id: labelId })}
      </label>
      <div className={[fieldStyles.control, styles.control].join(' ')}>
        <select
          id={id}
          className={[fieldStyles.input, styles.select].join(' ')}
          value={value}
          onChange={(event) => {
            // The browser only gives the value of one of the options.
            onChange(event.target.value as Value);
          }}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {intl.formatMessage({ id: option.labelId }, option.labelValues)}
            </option>
          ))}
        </select>
        <span className={styles.mark}>
          <Icon name="chevron-down" />
        </span>
      </div>
    </div>
  );
}
