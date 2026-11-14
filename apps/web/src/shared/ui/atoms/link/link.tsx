import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import styles from './link.module.css';

interface LinkProps {
  /** Where it goes: a path of the app, or an anchor of the page. */
  href: string;
  /** The id in the catalog of where it goes, which is also its accessible name. */
  labelId: MessageId;
  /** The values of an ICU message, such as `{ autoria: 'propia' }` in `celebrar.comentar.enlace`. */
  values?: Record<string, string | number>;
}

/**
 * A link of G2 that stands on its own, such as «Saltar» or «Ver mis insignias»: it goes somewhere,
 * in the color of links and underlined, so that it never depends on color, with the touch area of
 * every control (G2 § 0.2 and § 0.5). What acts instead of going, such as «Deshacer», is a button,
 * even where G2 draws it as a link.
 */
export function Link({ href, labelId, values }: LinkProps) {
  const intl = useIntl();
  return (
    <a href={href} className={styles.link}>
      {intl.formatMessage({ id: labelId }, values)}
    </a>
  );
}
