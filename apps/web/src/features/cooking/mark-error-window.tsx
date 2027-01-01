import { useId, useRef } from 'react';
import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { useModal } from '../../shared/ui/modal/use-modal';
import { Status } from '../../shared/ui/molecules/status/status';
import { usePressGuard } from '../../shared/ui/screen/use-press-guard';
import type { MarkErrorId } from '../marks/marks';
import styles from './mark-error-window.module.css';

interface MarkErrorWindowProps {
  errorId: MarkErrorId;
  /** How many times in a row it has failed. */
  times: number;
  /** It is taking long enough to try again to say so. */
  sending: boolean;
  onRetry: () => void;
  onClose: () => void;
}

/**
 * Why marking a recipe, or undoing it, failed, over the foot of the page (L21 of M5). It has no title: the
 * message is its name, so it is heard once when it opens. It stays still while it tries again, and only then
 * the message is in a live region, which says it again. Its buttons ignore the second tap of a double one.
 */
export function MarkErrorWindow({
  errorId,
  times,
  sending,
  onRetry,
  onClose,
}: MarkErrorWindowProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const { allows } = usePressGuard('window');
  useModal(dialog, true, () => close.current?.focus());
  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby={id}
      className={styles.window}
      // Escape. The page closes it, not the browser.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <Status id={id} tone="error" quiet={times === 1}>
        <span key={times}>
          <FormattedMessage id={errorId} />
        </span>
      </Status>
      <div className={styles.buttons}>
        <Button
          ref={close}
          variant="neutral"
          size="detail"
          labelId="comun.cerrar"
          onClick={() => {
            if (allows()) onClose();
          }}
        />
        <Button
          size="detail"
          labelId="comun.reintentar"
          inactive={sending}
          onClick={() => {
            if (allows()) onRetry();
          }}
        />
      </div>
    </dialog>
  );
}
