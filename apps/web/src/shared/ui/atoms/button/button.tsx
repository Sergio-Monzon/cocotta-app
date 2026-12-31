import type { Ref } from 'react';
import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import { Icon, type IconName } from '../icon/icon';
import styles from './button.module.css';

/** The heights of G1, by the name of their token: `button.height`, `-detail` and `-cook`. */
export type ButtonSize = 'min' | 'detail' | 'cook';

interface CommonProps {
  /** The id in the catalog of what the button does. */
  labelId: MessageId;
  /**
   * The id in the catalog of a longer accessible name, which starts with the text (WCAG 2.5.3), for one
   * whose text needs what is around it, as «Ver más» does.
   */
  nameId?: MessageId | undefined;
  /** The values of an ICU message, such as `{ ultimo: 'si' }` in `cocinar.siguiente`. */
  values?: Record<string, string | number>;
  /** Decorative: the label already says what the button does. */
  icon?: IconName;
  iconPosition?: 'start' | 'end';
  /** Only its icon shows in the compact mode of G2 § 12, and its label is still its name. */
  compactIcon?: boolean;
  type?: 'button' | 'submit';
  /**
   * Looks inactive and says so, but keeps the focus (G2 § 0.2). Pressing it calls
   * `onInactiveClick` instead of `onClick`, so that the page can show why it cannot continue.
   */
  inactive?: boolean;
  onClick?: () => void;
  onInactiveClick?: () => void;
  /** The id of the text that describes it, such as the error that an inactive button explains. */
  'aria-describedby'?: string | undefined;
  /** The button itself, for a dialog that gives the focus to it first (G2 § 0.5). */
  ref?: Ref<HTMLButtonElement>;
}

/**
 * Primary, with the brand's fill, moves forward. Secondary has the brand's outline. Neutral is the
 * secondary of the serious surfaces. Serious reports, blocks, claims or withdraws, always at the
 * height that G2 gives it (G2 § 0.2).
 */
type VariantProps =
  | { variant?: 'primary' | 'secondary' | 'neutral'; size?: ButtonSize }
  | { variant: 'serious'; size?: never };

export type ButtonProps = CommonProps & VariantProps;

/** A button of G2, with its text from the catalog and the focus ring of G1 in every theme. */
export function Button({
  labelId,
  nameId,
  values,
  icon,
  iconPosition = 'start',
  compactIcon = false,
  type = 'button',
  inactive = false,
  onClick,
  onInactiveClick,
  variant = 'primary',
  size = 'min',
  'aria-describedby': describedBy,
  ref,
}: ButtonProps) {
  const intl = useIntl();
  const className = [
    styles.button,
    styles[variant],
    variant === 'serious' ? undefined : styles[size],
    inactive ? styles.inactive : undefined,
    compactIcon ? styles.compactIcon : undefined,
  ]
    .filter(Boolean)
    .join(' ');
  const label = intl.formatMessage({ id: labelId }, values);
  const drawing = icon === undefined ? null : <Icon name={icon} />;

  return (
    <button
      ref={ref}
      type={type}
      className={className}
      aria-label={nameId === undefined ? undefined : intl.formatMessage({ id: nameId })}
      aria-disabled={inactive || undefined}
      aria-describedby={describedBy}
      onClick={inactive ? onInactiveClick : onClick}
    >
      {iconPosition === 'start' && drawing}
      {compactIcon ? <span>{label}</span> : label}
      {iconPosition === 'end' && drawing}
    </button>
  );
}
