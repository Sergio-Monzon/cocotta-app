import { useIntl } from 'react-intl';
import { Link as RouteLink } from 'wouter';

import type { MessageId } from '../../../i18n/message-ids';
import { Icon } from '../icon/icon';
import styles from './link.module.css';

interface LinkProps {
  /** Where it goes: a path of the app, an anchor of the page or, with `external`, another site. */
  href: string;
  /** The id in the catalog of where it goes, which is also its accessible name. */
  labelId: MessageId;
  /**
   * The id in the catalog of a longer accessible name, which starts with the text (WCAG 2.5.3), for one
   * whose text needs what is around it, as «Ver más» does.
   */
  nameId?: MessageId;
  /** The values of an ICU message, such as `{ autoria: 'propia' }` in `celebrar.comentar.enlace`. */
  values?: Record<string, string | number>;
  /** What its entry of the history carries, such as which screen opened it. Never about a person. */
  state?: object;
  /**
   * It leaves the app, as «Cómo cancelar con Apple» (G2 § 0.2 and § 2): it opens in a new tab,
   * shows the external-link icon after its text and says so in its accessible name.
   */
  external?: boolean;
}

/**
 * A path of the app: one `/` and then anything but a second `/` or a `\`, since browsers read both
 * `//host` and `/\host` as another site.
 */
function isAppPath(href: string): boolean {
  return /^\/(?![/\\])/.test(href);
}

/**
 * A link of G2 that stands on its own, such as «Saltar» or «Ver mis insignias»: it goes somewhere,
 * in the color of links and underlined, so that it never depends on color, with the touch area of
 * every control (G2 § 0.2 and § 0.5). What acts instead of going, such as «Deshacer», is a button,
 * even where G2 draws it as a link.
 *
 * A path of the app changes the screen through the router, with no new page load (ADR-0012). It is
 * still a real `<a href>`: a click with a modifier key or another button, an anchor and another site
 * are the browser's. A file that the server serves, such as `/licenses/…`, is no screen of the app,
 * so its link goes with `external`.
 */
export function Link({ href, labelId, nameId, values, state, external = false }: LinkProps) {
  const intl = useIntl();
  const text = intl.formatMessage({ id: labelId }, values);
  const name = nameId === undefined ? undefined : intl.formatMessage({ id: nameId });
  if (!external) {
    return isAppPath(href) ? (
      <RouteLink href={href} state={state} className={styles.link} aria-label={name}>
        {text}
      </RouteLink>
    ) : (
      <a href={href} className={styles.link} aria-label={name}>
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
      aria-label={intl.formatMessage({ id: 'comun.enlace_externo.a11y' }, { texto: name ?? text })}
    >
      {text}
      <Icon name="external-link" />
    </a>
  );
}
