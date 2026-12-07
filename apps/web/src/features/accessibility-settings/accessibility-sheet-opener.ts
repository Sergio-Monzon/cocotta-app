// What lets a screen open the accessibility sheet that the header owns (D-ACCSYNC: Ajustes also
// opens it). The sheet, its applier and its sync stay in `AccessibilitySettingsContainer`, once, in
// the header; a screen only asks for it to open, and says what had the focus, so that it comes back.

/** Opens the one accessibility sheet of the page. */
export interface AccessibilitySheetOpener {
  /**
   * Opens the sheet. `returnFocusTo` is the control that asked, which gets the focus back when the
   * sheet closes, also in a browser that does not focus a button when it is pressed (D-SHEETFOCUS).
   * Without one, the focus goes to the header button.
   */
  open: (returnFocusTo: HTMLElement | null) => void;
  /** The container of the sheet listens here. Returns how to stop. */
  listen: (listener: (returnFocusTo: HTMLElement | null) => void) => () => void;
}

/** One opener for the page: `app.tsx` creates it and gives it to the sheet and to the screens. */
export function createAccessibilitySheetOpener(): AccessibilitySheetOpener {
  const listeners = new Set<(returnFocusTo: HTMLElement | null) => void>();
  return {
    open: (returnFocusTo) => {
      for (const listener of listeners) listener(returnFocusTo);
    },
    listen: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
