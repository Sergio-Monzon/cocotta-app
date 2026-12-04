import { Link as RouteLink } from 'wouter';

import type { MessageId } from '../../../i18n/message-ids';
import styles from '../icon-button/icon-button.module.css';
import { Icon, type IconName } from '../icon/icon';

interface IconLinkProps {
  /** The screen of the app that it opens, as a path, such as `/settings`. */
  href: string;
  /** Its icon, such as Lucide's `user` for «Perfil». */
  name: IconName;
  /** The id in the catalog of its accessible name: it has no visible text. */
  labelId: MessageId;
}

/**
 * The link variant of the header icon button of G2 § 0.2, for one that opens another screen, as
 * «Perfil» (G2 § 15, c16, and the open point of § 15; D-SETTINGSMIN). A button acts and a link goes
 * somewhere, so this one is an `<a href>`, which navigates through the router without loading the
 * page again (ADR-0012), and can open in another tab or be copied like any link.
 *
 * It looks and behaves as `IconButton` because it takes the rules of its module, not a copy of
 * them: 44 × 44 at least, its icon at `icon.size.md`, no color on hover or when pressed, sinking
 * 1 px when pressed, and the focus ring of G1 (D-HEADERICON and D-HEADERICONSTATE). That module
 * already gives an element that is not a `<button>` the `box-sizing` that its 44 px need.
 */
export function IconLink({ href, name, labelId }: IconLinkProps) {
  return (
    <RouteLink href={href} className={styles.button}>
      <Icon name={name} labelId={labelId} />
    </RouteLink>
  );
}
