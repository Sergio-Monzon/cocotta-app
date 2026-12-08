// The accessibility choices of ACC-1, as `public/theme.js` keeps them on this device (ADR-0010).
// That plain script is the only place that reads, stores and applies them, before the first paint
// and afterwards, so the settings sheet goes through `window.cocottaAccessibility` and never reads
// the storage or sets the attributes of `<html>` itself.

/** Light or dark (D-ACCTHEME). `system` follows `prefers-color-scheme`. */
export type ThemeChoice = 'system' | 'light' | 'dark';

/** The two levels of contrast of the tokens (D-ACCSYSTEM). `system` follows `prefers-contrast`. */
export type ContrastChoice = 'system' | 'normal' | 'more';

/** Full or reduced motion (D-ACCSYSTEM). `system` follows `prefers-reduced-motion`. */
export type MotionChoice = 'system' | 'full' | 'reduce';

/** The steps of the text size (D-ACCSIZE). 1 is the browser's own size, the «Sistema» of this one. */
export type TextScale = 1 | 1.25 | 1.5 | 1.75 | 2;

/** What a person chose, never what it resolves to: `system` keeps following the system. */
export interface AccessibilityChoices {
  readonly theme: ThemeChoice;
  readonly contrast: ContrastChoice;
  readonly motion: MotionChoice;
  readonly textScale: TextScale;
}

export interface AccessibilityPreferences {
  /** The current choices. A missing or invalid one reads as its default: `system`, or 1. */
  read(): AccessibilityChoices;
  /**
   * Keeps the choices on this device and applies them at once. An invalid one is stored as its
   * default. If the device cannot keep them, they still apply to this page. Returns what it kept.
   */
  save(choices: AccessibilityChoices): AccessibilityChoices;
  /**
   * Calls `listener` after another tab of the page kept new choices, which this page already
   * applies and `read` gives; never after `save` of this page. Returns how to stop.
   */
  subscribe(listener: () => void): () => void;
  /**
   * The account, by its uid, that the choices of this device have still to reach, because sending
   * them failed (D-ACCSYNCFAIL); `null` for none, or for a mark that the device cannot read.
   */
  pendingAccount(): string | null;
  /** Marks the choices of this device as still to reach `account`, in place of any other mark. */
  markPending(account: string): void;
  /** Clears the mark, only if it is for `account`. */
  clearPending(account: string): void;
}

declare global {
  interface Window {
    /** Set by `public/theme.js`, which `index.html` loads before anything else. */
    cocottaAccessibility?: AccessibilityPreferences;
  }
}
