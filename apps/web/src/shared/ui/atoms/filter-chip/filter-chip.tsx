import type { Ref } from 'react';
import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import { Icon } from '../icon/icon';
import styles from './filter-chip.module.css';

interface FilterChipProps {
  /** The id in the catalog of the filter, such as «Hasta 30 min». */
  labelId: MessageId;
  /** The values of its ICU message. */
  values?: Record<string, string | number> | undefined;
  /** A person asked to take the filter out. */
  onRemove: () => void;
  /** The button itself, for the screen that gives it the focus when the one next to it goes away. */
  ref?: Ref<HTMLButtonElement> | undefined;
}

/**
 * A filter that is on (b4 of M4): one button, wherever it is pressed, that takes it out. Its name says
 * so, «Quitar el filtro: Hasta 30 min», with what is seen in it (WCAG 2.5.3).
 */
export function FilterChip({ labelId, values, onRemove, ref }: FilterChipProps) {
  const intl = useIntl();
  const filter = intl.formatMessage({ id: labelId }, values);
  return (
    <button
      ref={ref}
      type="button"
      className={styles.chip}
      aria-label={intl.formatMessage({ id: 'buscar.filtro.quitar' }, { filtro: filter })}
      onClick={onRemove}
    >
      {filter}
      <span className={styles.icon}>
        <Icon name="x" />
      </span>
    </button>
  );
}
