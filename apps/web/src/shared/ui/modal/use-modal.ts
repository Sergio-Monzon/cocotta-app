import { useEffectEvent, useLayoutEffect, type RefObject } from 'react';

/**
 * Whether the page is in the compact mode of G2 § 12 (`e` ≥ 1.5), which the script before the
 * first paint marks with `data-text-scale="compact"` on the root, as the tab bar reads it.
 */
export function isCompact(): boolean {
  return document.documentElement.dataset.textScale === 'compact';
}

/**
 * Shows a native `<dialog>` as a modal one while the page says `open`, and closes it when the page
 * says otherwise or when the component leaves. While it is open, the browser keeps it above the
 * page and makes the rest of the page inert, so the focus cannot leave it for the page behind.
 *
 * On opening, `focusFirst` gives the focus to what the modal starts with: the dialog and the sheet
 * have rules of their own (G2 § 0.2 and § 0.5, D-SHEETFOCUS). On closing, the focus goes back to
 * what had it before, such as the button that opened it.
 */
export function useModal(
  dialog: RefObject<HTMLDialogElement | null>,
  open: boolean,
  focusFirst: () => void,
): void {
  const focus = useEffectEvent(focusFirst);

  useLayoutEffect(() => {
    if (!open) return;
    // The component always draws its `<dialog>`, so it is there by the time this runs.
    const element = dialog.current as HTMLDialogElement;
    const opener = document.activeElement as HTMLElement | null;
    element.showModal();
    focus();
    return () => {
      element.close();
      opener?.focus();
    };
  }, [dialog, open]);
}
