import { useEffectEvent, useLayoutEffect, type RefObject } from 'react';

/**
 * Whether the page is in the compact mode of G2 § 12 (`e` ≥ 1.5), which the script before the
 * first paint marks with `data-text-scale="compact"` on the root, as the tab bar reads it.
 */
export function isCompact(): boolean {
  return document.documentElement.dataset.textScale === 'compact';
}

/** What a modal of G2 gives the focus to, and what scrolls when its content does not fit. */
interface ModalParts {
  /** The native `<dialog>`, which the component always draws. */
  dialog: RefObject<HTMLDialogElement | null>;
  /** The title, with `tabIndex={-1}`, which names it. */
  title: RefObject<HTMLElement | null>;
  /** The option that changes nothing, such as «Cancelar» or «Cerrar». */
  safest: RefObject<HTMLElement | null>;
  /** What scrolls when the content is taller than the modal. */
  scroller: RefObject<HTMLElement | null>;
}

/**
 * Shows a native `<dialog>` as a modal one while the page says `open`, and closes it when the page
 * says otherwise or when the component leaves. While it is open, the browser keeps it above the
 * page and makes the rest of the page inert, so the focus cannot leave it for the page behind.
 *
 * On opening, the focus goes to the option that changes nothing; when the content scrolls, in the
 * compact mode or because it does not fit, it goes to the title instead, so that a person reads
 * what the choice means before making it, and the first Tab reaches that option (G2 § 0.2 and
 * § 0.5, D-SHEETTALL). On closing, it goes back to what had it before, such as the button that
 * opened it.
 */
export function useModal({ dialog, title, safest, scroller }: ModalParts, open: boolean): void {
  const focusFirst = useEffectEvent(() => {
    const content = scroller.current as HTMLElement;
    const scrolls = isCompact() || content.scrollHeight > content.clientHeight;
    (scrolls ? title : safest).current?.focus();
  });

  useLayoutEffect(() => {
    if (!open) return;
    // The component always draws its `<dialog>`, so it is there by the time this runs.
    const element = dialog.current as HTMLDialogElement;
    const opener = document.activeElement as HTMLElement | null;
    element.showModal();
    focusFirst();
    return () => {
      element.close();
      opener?.focus();
    };
  }, [dialog, open]);
}
