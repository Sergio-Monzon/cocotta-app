import { Link as RouteLink } from 'wouter';
import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import type { ButtonSize } from '../button/button';
import styles from '../button/button.module.css';
import { Icon, type IconName } from '../icon/icon';

interface ButtonLinkProps {
  /** The screen of the app that it opens, as a path, such as `/recipes/new`. */
  href: string;
  /** The id in the catalog of where it goes, which is also its accessible name. */
  labelId: MessageId;
  /** Decorative: the label already says where it goes. */
  icon?: IconName;
  /** Primary for the way forward of the screen, and secondary for any other (G2 § 0.2). */
  variant?: 'primary' | 'secondary';
  size?: ButtonSize;
  /** What its entry of the history carries, such as which screen opened it. Never about a person. */
  state?: object;
}

/**
 * The link variant of the button of G2 § 0.2, for one that opens another screen, such as «Nueva
 * receta» or «Editar» (§ 16). A button acts and a link goes somewhere, so this one is an `<a href>`,
 * which navigates through the router without loading the page again (ADR-0012), and can open in
 * another tab like any link. As `IconLink`, it takes the rules of `Button`, not a copy of them.
 */
export function ButtonLink({
  href,
  labelId,
  icon,
  variant = 'primary',
  size = 'min',
  state,
}: ButtonLinkProps) {
  const intl = useIntl();
  return (
    <RouteLink
      href={href}
      state={state}
      className={[styles.button, styles[variant], styles[size]].join(' ')}
    >
      {icon !== undefined && <Icon name={icon} />}
      {intl.formatMessage({ id: labelId })}
    </RouteLink>
  );
}
