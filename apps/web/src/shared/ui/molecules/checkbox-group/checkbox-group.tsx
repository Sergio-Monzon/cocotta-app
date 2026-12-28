import { useId, type ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import styles from './checkbox-group.module.css';

interface CheckboxGroupProps {
  /** The id in the catalog of its legend, which names the group. */
  legendId: MessageId;
  /** The id of the help line under the legend, which describes the group. */
  helpId: MessageId;
  /** Its checkboxes, in the order in which they are read. */
  children: ReactNode;
}

/**
 * Checkboxes that answer one question, such as «Excluir alérgenos» (b3 of M4): a `fieldset` with its
 * legend and its help, as `RadioGroup`, in as many columns as fit, and one when the text is large.
 */
export function CheckboxGroup({ legendId, helpId, children }: CheckboxGroupProps) {
  const helpTextId = useId();
  return (
    <fieldset className={styles.group} aria-describedby={helpTextId}>
      <legend className={styles.legend}>
        <FormattedMessage id={legendId} />
      </legend>
      <p id={helpTextId} className={styles.help}>
        <FormattedMessage id={helpId} />
      </p>
      <div className={styles.boxes}>{children}</div>
    </fieldset>
  );
}
