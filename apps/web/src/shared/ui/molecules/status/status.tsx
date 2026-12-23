import { Children, type ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

import { CodedError } from '../../../errors/coded-error';
import { CODES } from '../../../errors/codes';
import type { MessageId } from '../../../i18n/message-ids';
import { Icon, type IconName } from '../../atoms/icon/icon';
import styles from './status.module.css';

export type StatusTone = 'info' | 'success' | 'warning' | 'error';

/**
 * The prefix and the icon of each state (G1 § 3.4). The prefix is the component's, never the
 * message's (header of G2's catalog). Each icon has a shape of its own, as G2's board draws them.
 */
const TONES = {
  info: { prefix: 'estado.prefijo.info', icon: 'info' },
  success: { prefix: 'estado.prefijo.hecho', icon: 'circle-check' },
  warning: { prefix: 'estado.prefijo.aviso', icon: 'triangle-alert' },
  error: { prefix: 'estado.prefijo.error', icon: 'octagon-x' },
} as const satisfies Record<StatusTone, { prefix: MessageId; icon: IconName }>;

interface StatusProps {
  tone: StatusTone;
  /** The message, from the catalog. Without one, nothing shows, but the live regions stay. */
  children?: ReactNode;
  /** For the `aria-describedby` of a control that the message explains. */
  id?: string;
  /**
   * Shows the message outside the live regions, so that it is not announced: for one that another place
   * of the page has just said.
   */
  quiet?: boolean;
}

/**
 * A state of G1: pale fill, border, an icon with a shape of its own and a written prefix, so that
 * the color is never alone. An error interrupts a screen reader (`role="alert"`), and the rest wait
 * their turn (`role="status"`), as G2 § 0.5 asks.
 *
 * Both live regions are always on the page, also with no message, because a screen reader only
 * announces a change in a region that was already there (G2 § 0.5). So the page keeps a `Status`
 * mounted and changes its message, and an error that follows a polite message is announced too.
 * A tone that it does not know, which can only arrive untyped, throws `STATUS_TONE_UNKNOWN`.
 */
export function Status({ tone, children, id, quiet = false }: StatusProps) {
  if (!Object.hasOwn(TONES, tone)) throw new CodedError(CODES.STATUS_TONE_UNKNOWN);
  const { prefix, icon } = TONES[tone];
  const message =
    Children.toArray(children).length === 0 ? null : (
      <p id={id} className={[styles.status, styles[tone]].join(' ')}>
        <span className={styles.mark}>
          <Icon name={icon} />
        </span>
        <span>
          <FormattedMessage
            id="estado.con_prefijo"
            values={{
              prefijo: <FormattedMessage id={prefix} />,
              mensaje: children,
              strong: (chunks) => <strong>{chunks}</strong>,
            }}
          />
        </span>
      </p>
    );
  const interrupts = tone === 'error';

  return (
    <div>
      {quiet && message}
      <div role="status">{quiet || interrupts ? null : message}</div>
      <div role="alert">{!quiet && interrupts ? message : null}</div>
    </div>
  );
}
