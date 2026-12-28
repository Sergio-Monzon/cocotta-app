import {
  useId,
  useLayoutEffect,
  useRef,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import { IconButton } from '../../atoms/icon-button/icon-button';
import { useModal } from '../../modal/use-modal';
import { numberToken } from '../../tokens/read-token';
import styles from './sheet.module.css';

/** Where the pointer was, and when: its height on the page and the `timeStamp` of its event. */
interface Sample {
  y: number;
  time: number;
}

/** A drag of the sheet, from its handle or its header. */
interface Drag {
  pointer: number;
  start: number;
  /** The last two places of the pointer, to read how fast it went when it let go. */
  previous: Sample | undefined;
  latest: Sample;
}

/** How far down from where it rests a pointer has taken the sheet, never above it. */
const offsetOf = (drag: Drag, y: number) => Math.max(0, y - drag.start);

/**
 * How fast the pointer went down in its last move, in px/ms, over the time from the start of that
 * move until it let go: a pointer that stops before letting go has no speed left, as a finger that
 * stops. Up is negative.
 */
function velocityOf({ previous, latest }: Drag, releasedAt: number): number {
  if (previous === undefined || releasedAt <= previous.time) return 0;
  return (latest.y - previous.y) / (releasedAt - previous.time);
}

interface SheetProps {
  /** Whether the sheet is open. The page decides, also after `onClose`. */
  open: boolean;
  /** The id in the catalog of its title, which names it. */
  titleId: MessageId;
  titleValues?: Record<string, string | number>;
  /** The title itself, for a page that takes the focus to it when what the sheet holds changes. */
  titleRef?: RefObject<HTMLHeadingElement | null>;
  /** The `id` of the title in the page, for what the title also describes. */
  titleElementId?: string;
  /**
   * The id in the catalog of a note under its title, in `body-sm`, which describes it, such as the
   * note of the settings sheet (G2 § 14).
   */
  descriptionId?: MessageId;
  /**
   * A person asked to close it, by the option that changes nothing: its close button, Escape, the
   * scrim or a drag down (D-OVERLAYCLOSE).
   */
  onClose: () => void;
  /** What it holds, from the catalog, such as the reasons and the details of a report (14b). */
  children: ReactNode;
  /** Its buttons, at the end, one under the other, such as «Enviar reporte». */
  actions?: ReactNode;
  /**
   * Keeps `actions` in sight at the foot while the rest scrolls, for a sheet longer than a phone (b3 of
   * M4). With large text or on a very low screen they scroll too, so that they do not cover the rest.
   */
  pinnedActions?: boolean;
}

/**
 * The bottom sheet of G2 § 0.2 (14b; the board's `.sheetp` and `.handle`): a modal dialog named by
 * its title, with the handle, a header with its title and its close button, its content and its
 * buttons. It closes, by asking the page, with the close button, Escape, the scrim, or a drag down
 * from the handle or the header that goes more than a third of its height, or a flick down at
 * `motion.velocity.dismiss` or faster; otherwise it goes back in `motion.duration.fast`
 * (D-OVERLAYCLOSE, D-SHEETSWIPE and D-SWIPEVELOCITY). The close button and the scrim are the
 * single-pointer alternatives of the drag (WCAG 2.5.1). The focus starts on its title, at every text
 * scale, as 14b, and goes back to what opened it (D-SHEETFOCUS). A velocity token that the page
 * lacks throws `TOKEN_UNREADABLE`.
 */
export function Sheet({
  open,
  titleId,
  titleValues,
  titleRef,
  titleElementId,
  descriptionId,
  onClose,
  children,
  actions,
  pinnedActions = false,
}: SheetProps) {
  const intl = useIntl();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const ownTitle = useRef<HTMLHeadingElement>(null);
  const title = titleRef ?? ownTitle;
  const drag = useRef<Drag | null>(null);
  /** Whether the press that may end in a click on the scrim started on the scrim. */
  const fromScrim = useRef(false);

  // A sheet that a drag closed keeps its place while it leaves; it rests again when it opens.
  useLayoutEffect(() => {
    if (!open) return;
    const sheet = dialog.current as HTMLDialogElement;
    delete sheet.dataset.drag;
    sheet.style.removeProperty('--sheet-drag');
  }, [open]);
  // D-SHEETFOCUS: on its title, at every text scale, as 14b; the first Tab reaches «Cerrar».
  useModal(dialog, open, () => {
    title.current?.focus();
  });

  const titleTextId = titleElementId ?? `${id}-title`;
  const descriptionTextId = `${id}-description`;
  const sheet = () => dialog.current as HTMLDialogElement;

  // Escape: what the close button does. The page closes the sheet, not the browser.
  const onEscape = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onClose();
  };

  // The browser sends a press on the scrim, its `::backdrop`, to the `<dialog>` itself, which the
  // panel fills: only a press that starts and ends there is on the scrim.
  const onPointerDown = (event: PointerEvent<HTMLDialogElement>) => {
    fromScrim.current = event.target === event.currentTarget;
  };
  const onClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget && fromScrim.current) onClose();
  };

  const startDrag = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || (event.target as Element).closest('button') !== null) return;
    const at = { y: event.clientY, time: event.timeStamp };
    drag.current = { pointer: event.pointerId, start: at.y, previous: undefined, latest: at };
    sheet().dataset.drag = 'dragging';
  };

  /** The drag that this event belongs to, if any. */
  const dragOf = (event: PointerEvent<HTMLDialogElement>) =>
    drag.current?.pointer === event.pointerId ? drag.current : null;

  const onPointerMove = (event: PointerEvent<HTMLDialogElement>) => {
    const current = dragOf(event);
    if (current === null) return;
    current.previous = current.latest;
    current.latest = { y: event.clientY, time: event.timeStamp };
    sheet().style.setProperty('--sheet-drag', `${String(offsetOf(current, event.clientY))}px`);
  };

  /** Back to where it rests, in `motion.duration.fast`. */
  const settle = () => {
    sheet().dataset.drag = 'settling';
    sheet().style.removeProperty('--sheet-drag');
  };

  const onPointerUp = (event: PointerEvent<HTMLDialogElement>) => {
    const current = dragOf(event);
    if (current === null) return;
    drag.current = null;
    const third = sheet().getBoundingClientRect().height / 3;
    if (
      offsetOf(current, event.clientY) > third ||
      velocityOf(current, event.timeStamp) >= numberToken(sheet(), '--cc-motion-velocity-dismiss')
    ) {
      // It leaves from where it was let go.
      delete sheet().dataset.drag;
      onClose();
      return;
    }
    settle();
  };

  // The browser took the pointer, such as for a scroll: the sheet goes back.
  const onPointerCancel = (event: PointerEvent<HTMLDialogElement>) => {
    if (dragOf(event) === null) return;
    drag.current = null;
    settle();
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleTextId}
      aria-describedby={descriptionId === undefined ? undefined : descriptionTextId}
      className={styles.sheet}
      onCancel={onEscape}
      onPointerDown={onPointerDown}
      onClick={onClick}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <div className={styles.panel}>
        <div className={styles.handle} aria-hidden="true" onPointerDown={startDrag} />
        <div className={styles.header} onPointerDown={startDrag}>
          <h2 ref={title} id={titleTextId} tabIndex={-1} className={styles.title}>
            {intl.formatMessage({ id: titleId }, titleValues)}
          </h2>
          <IconButton name="x" labelId="comun.cerrar" onClick={onClose} />
        </div>
        <div className={styles.body}>
          {descriptionId !== undefined && (
            <p id={descriptionTextId} className={styles.description}>
              {intl.formatMessage({ id: descriptionId })}
            </p>
          )}
          {children}
        </div>
        {actions !== undefined && (
          <div
            className={[styles.actions, pinnedActions && styles.pinned].filter(Boolean).join(' ')}
          >
            {actions}
          </div>
        )}
      </div>
    </dialog>
  );
}
