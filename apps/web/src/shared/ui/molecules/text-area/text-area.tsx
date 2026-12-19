import { useId, type ReactNode } from 'react';
import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import fieldStyles from '../text-field/text-field.module.css';
import styles from './text-area.module.css';

interface TextAreaProps {
  /** The id in the catalog of its label, which is its accessible name (D-FIELDLABEL). */
  labelId: MessageId;
  /** The values of its label, such as `{ n: 2 }` in `receta.form.paso`. */
  labelValues?: Record<string, string | number>;
  /** What acts on the field, beside its label, such as the buttons that move a step (rc8 of § 16). */
  actions?: ReactNode;
  value: string;
  /** Receives the text after each change. */
  onChange: (value: string) => void;
  /** The most characters that it takes. The browser stops there (D-FIELDLIMIT). */
  maxLength?: number;
}

/**
 * The field of several lines of G2, whose first screen is the form of a recipe (§ 16, rc8). It looks
 * as `TextField` because it takes its rules, and grows with what is written where the browser can.
 */
export function TextArea({
  labelId,
  labelValues,
  actions,
  value,
  onChange,
  maxLength,
}: TextAreaProps) {
  const intl = useIntl();
  const id = useId();
  return (
    <div className={fieldStyles.field}>
      <div className={styles.head}>
        <label htmlFor={id} className={[fieldStyles.label, styles.label].join(' ')}>
          {intl.formatMessage({ id: labelId }, labelValues)}
        </label>
        {actions !== undefined && <div className={styles.actions}>{actions}</div>}
      </div>
      <div className={fieldStyles.control}>
        <textarea
          id={id}
          className={[fieldStyles.input, styles.area].join(' ')}
          value={value}
          maxLength={maxLength}
          onChange={(event) => {
            onChange(event.target.value);
          }}
        />
      </div>
    </div>
  );
}
