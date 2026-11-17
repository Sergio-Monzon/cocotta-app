import { useIntl } from 'react-intl';

import { CodedError } from '../../../errors/coded-error';
import { CODES } from '../../../errors/codes';
import type { MessageId } from '../../../i18n/message-ids';
import styles from './icon.module.css';
import { LUCIDE_ICONS, type LucideIconName } from './lucide-icons';
import { OWN_ICONS, type OwnIconName } from './own-icons';

/** The stroke of every icon on the 24-unit grid, Lucide's and our own. It scales with the icon (E4). */
export const STROKE_WIDTH = 1.75;

/** A Lucide icon by its Lucide name, or one of the 19 own icons of G1 by the name of its file. */
export type IconName = LucideIconName | OwnIconName;

interface IconProps {
  name: IconName;
  /**
   * The id in the catalog of the accessible name, for an icon that stands alone. Without it the
   * icon is decorative and hidden, because the text beside it already says what it means (E4 § 6.1).
   */
  labelId?: MessageId;
}

function isLucideName(name: IconName): name is LucideIconName {
  return Object.hasOwn(LUCIDE_ICONS, name);
}

function isOwnName(name: IconName): name is OwnIconName {
  return Object.hasOwn(OWN_ICONS, name);
}

/**
 * An icon of G1, in the color of the text around it and at its size: G1 has no icon sizes of its
 * own yet, so it follows the typography token of its context (ADR-0009). A name that it does not
 * know, which can only arrive untyped, throws `ICON_NAME_UNKNOWN`.
 */
export function Icon({ name, labelId }: IconProps) {
  const intl = useIntl();
  const a11y =
    labelId === undefined
      ? { 'aria-hidden': true }
      : { role: 'img', 'aria-label': intl.formatMessage({ id: labelId }) };

  if (isLucideName(name)) {
    const Drawing = LUCIDE_ICONS[name];
    return <Drawing className={styles.icon} strokeWidth={STROKE_WIDTH} {...a11y} />;
  }
  if (!isOwnName(name)) throw new CodedError(CODES.ICON_NAME_UNKNOWN);

  const Drawing = OWN_ICONS[name];
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={STROKE_WIDTH}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...a11y}
    >
      <Drawing />
    </svg>
  );
}
