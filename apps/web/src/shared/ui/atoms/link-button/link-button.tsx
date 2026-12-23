import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import linkStyles from '../link/link.module.css';
import styles from './link-button.module.css';

interface LinkButtonProps {
  /** The id in the catalog of its text. */
  labelId: MessageId;
  /**
   * The id in the catalog of its accessible name, which starts with its text (WCAG 2.5.3) and says of
   * what it is, for one that a list repeats.
   */
  nameId: MessageId;
  /** The values of both messages. */
  values?: Record<string, string>;
  onClick: () => void;
}

/**
 * A button that G2 draws as a link, such as «Indicar alérgenos» in the row of an ingredient (G2 § 0.2):
 * it acts and goes nowhere, so it is a `<button>`. It takes the rules of `Link`, not a copy of them.
 */
export function LinkButton({ labelId, nameId, values, onClick }: LinkButtonProps) {
  const intl = useIntl();
  return (
    <button
      type="button"
      className={[linkStyles.link, styles.button].join(' ')}
      aria-label={intl.formatMessage({ id: nameId }, values)}
      onClick={onClick}
    >
      {intl.formatMessage({ id: labelId }, values)}
    </button>
  );
}
