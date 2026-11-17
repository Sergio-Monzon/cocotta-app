import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import { Icon } from '../icon/icon';
import styles from './link.module.css';

interface LinkProps {
  /** Where it goes: a path of the app, an anchor of the page or, with `external`, another site. */
  href: string;
  /** The id in the catalog of where it goes, which is also its accessible name. */
  labelId: MessageId;
  /** The values of an ICU message, such as `{ autoria: 'propia' }` in `celebrar.comentar.enlace`. */
  values?: Record<string, string | number>;
  /**
   * It leaves the app, as «Cómo cancelar con Apple» (G2 § 0.2 and § 2): it opens in a new tab,
   * shows the external-link icon after its text and says so in its accessible name.
   */
  external?: boolean;
}

/**
 * A link of G2 that stands on its own, such as «Saltar» or «Ver mis insignias»: it goes somewhere,
 * in the color of links and underlined, so that it never depends on color, with the touch area of
 * every control (G2 § 0.2 and § 0.5). What acts instead of going, such as «Deshacer», is a button,
 * even where G2 draws it as a link.
 */
export function Link({ href, labelId, values, external = false }: LinkProps) {
  const intl = useIntl();
  const text = intl.formatMessage({ id: labelId }, values);
  if (!external) {
    return (
      <a href={href} className={styles.link}>
        {text}
      </a>
    );
  }
  // The name starts with the visible text (WCAG 2.5.3), and the new tab gets no hold on this page.
  return (
    <a
      href={href}
      className={styles.link}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={intl.formatMessage({ id: 'comun.enlace_externo.a11y' }, { texto: text })}
    >
      {text}
      <Icon name="external-link" />
    </a>
  );
}
