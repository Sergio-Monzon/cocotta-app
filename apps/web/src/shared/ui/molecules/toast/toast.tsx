import { useEffect, useRef, useState } from 'react';
import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import { Icon } from '../../atoms/icon/icon';
import { durationToken } from '../../tokens/read-token';
import styles from './toast.module.css';

/** What a toast says. */
export interface ToastMessage {
  /** A new number for each toast, so that the same text said again is a new toast. */
  id: number;
  /** The id in the catalog of what it says, such as «Has bloqueado a {alias}». */
  textId: MessageId;
  values?: Record<string, string | number>;
}

interface ToastProps {
  /**
   * The toast to show. A new one, with a new `id`, replaces the one shown; `null` shows none. The
   * page keeps the toast mounted, so that its live region is there before its first text.
   */
  message: ToastMessage | null;
}

/**
 * The toast of G2 § 0.2 (14d; the board's `.toast`): a polite live region, on the page before any
 * toast, where each toast replaces the one shown (§ 0.5). A toast says its text with the board's
 * check, in the colors of the serious button and with no border (D-TOASTBORDER), and leaves after
 * exactly `motion.duration.toast-min`, 6 s on every platform (D-TOASTTIME and D-TOASTANDROID). The
 * pointer over it stops the time, and leaving starts the 6 s again. It has no close button, and
 * nothing in it takes the focus. The page places it, `space.stack-lg` above what is at the bottom
 * (D-TOASTPLACE). A duration token that the page lacks throws `TOKEN_UNREADABLE`.
 */
export function Toast({ message }: ToastProps) {
  const intl = useIntl();
  const region = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The toast whose time is over, which stays in the region, hidden, while it leaves. */
  const [over, setOver] = useState<number | null>(null);

  const stop = () => {
    clearTimeout(timer.current);
  };
  /** Gives the toast shown its 6 s, from now. */
  const start = () => {
    stop();
    if (message === null) return;
    const { id } = message;
    const lasts = durationToken(region.current as HTMLDivElement, '--cc-motion-duration-toast-min');
    timer.current = setTimeout(() => {
      setOver(id);
    }, lasts);
  };

  // A new toast, by its id, gets its own 6 s; the page drawing the same one again changes nothing.
  const id = message?.id;
  useEffect(() => {
    start();
    return stop;
  }, [id]);

  return (
    <div ref={region} role="status">
      {message !== null && (
        <div
          key={message.id}
          className={styles.toast}
          hidden={over === message.id}
          onPointerEnter={stop}
          onPointerLeave={start}
        >
          <Icon name="check" />
          <span>{intl.formatMessage({ id: message.textId }, message.values)}</span>
        </div>
      )}
    </div>
  );
}
