import { useId, useRef, type ReactNode, type SyntheticEvent } from 'react';
import { useIntl } from 'react-intl';

import { CodedError } from '../../../errors/coded-error';
import { CODES } from '../../../errors/codes';
import type { MessageId } from '../../../i18n/message-ids';
import { Button } from '../../atoms/button/button';
import { isCompact, useModal } from '../../modal/use-modal';
import styles from './dialog.module.css';

/** The two buttons that can confirm, by the rule of G2 § 0.2: serious, or primary to move forward. */
const CONFIRM_VARIANTS = { primary: 'primary', serious: 'serious' } as const;

export type DialogConfirmVariant = keyof typeof CONFIRM_VARIANTS;

/** The values of an ICU message. */
type Values = Record<string, string | number>;

interface DialogProps {
  /** Whether the dialog is open. The page decides, also after `onCancel` and `onConfirm`. */
  open: boolean;
  /** The id in the catalog of its title, which names it. */
  titleId: MessageId;
  titleValues?: Values;
  /** What it says, from the catalog, which describes it, such as the consequences of 14c. */
  children: ReactNode;
  /** The id of the option that changes nothing, such as «Cancelar» or «Mantener Premium». */
  cancelId: MessageId;
  /** A person chose the option that changes nothing, with its button or with Escape. */
  onCancel: () => void;
  /** The id of the option that does what the dialog asks, such as «Bloquear». */
  confirmId: MessageId;
  confirmValues?: Values;
  /** Serious to report, block or withdraw; primary, the default, to move forward. */
  confirmVariant?: DialogConfirmVariant | undefined;
  onConfirm: () => void;
  /**
   * Stacks the two options at full width, as 15d draws them, instead of side by side (D-DIALOGSTACK).
   * In the compact mode they are always stacked.
   */
  stacked?: boolean;
}

/**
 * The confirmation dialog of G2 § 0.2 (14c, 15d and 16f; the board's `.dialog`): a modal alert
 * dialog, named by its title and described by its body, with the option that changes nothing
 * first, as a neutral button, and the confirmation after it, side by side or stacked (D-DIALOGSTACK). The focus starts on the option that
 * changes nothing, or on the title when the dialog scrolls, and goes back to what opened it. Escape
 * does what that option does, and the scrim does not close it (D-OVERLAYCLOSE): the page closes it
 * with `open`. A confirmation that it does not know, which can only arrive untyped, throws
 * `DIALOG_CONFIRM_VARIANT_UNKNOWN`.
 */
export function Dialog({
  open,
  titleId,
  titleValues,
  children,
  cancelId,
  onCancel,
  confirmId,
  confirmValues,
  confirmVariant = 'primary',
  onConfirm,
  stacked = false,
}: DialogProps) {
  const intl = useIntl();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  // G2 § 0.5: the focus starts on the option that changes nothing; when the dialog scrolls, in the
  // compact mode or because its content does not fit, on the title, so that a person reads what
  // the choice means before making it, and the first Tab reaches that option.
  useModal(dialog, open, () => {
    const content = dialog.current as HTMLDialogElement;
    const scrolls = isCompact() || content.scrollHeight > content.clientHeight;
    (scrolls ? title : cancel).current?.focus();
  });
  if (!Object.hasOwn(CONFIRM_VARIANTS, confirmVariant)) {
    throw new CodedError(CODES.DIALOG_CONFIRM_VARIANT_UNKNOWN);
  }
  const titleTextId = `${id}-title`;
  const bodyId = `${id}-body`;

  // Escape: what the option that changes nothing does. The page closes the dialog, not the browser.
  const onEscape = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onCancel();
  };

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby={titleTextId}
      aria-describedby={bodyId}
      className={styles.dialog}
      onCancel={onEscape}
    >
      <h2 ref={title} id={titleTextId} tabIndex={-1} className={styles.title}>
        {intl.formatMessage({ id: titleId }, titleValues)}
      </h2>
      <div id={bodyId} className={styles.body}>
        {children}
      </div>
      <div className={[styles.actions, stacked ? styles.stacked : undefined].join(' ')}>
        <Button
          ref={cancel}
          variant="neutral"
          size="detail"
          labelId={cancelId}
          onClick={onCancel}
        />
        {/* The serious button takes no `size`: `button.serious-height` always makes it 52 px. */}
        {confirmVariant === 'serious' ? (
          <Button
            variant="serious"
            labelId={confirmId}
            values={confirmValues}
            onClick={onConfirm}
          />
        ) : (
          <Button
            variant="primary"
            size="detail"
            labelId={confirmId}
            values={confirmValues}
            onClick={onConfirm}
          />
        )}
      </div>
    </dialog>
  );
}
