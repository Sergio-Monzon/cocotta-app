import { useEffect, useRef, useState } from 'react';

import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type {
  AccessibilityChoices,
  AccessibilityPreferences,
} from '../../shared/preferences/accessibility-preferences';
import { IconButton } from '../../shared/ui/atoms/icon-button/icon-button';
import { durationToken } from '../../shared/ui/tokens/read-token';
import { AccessibilitySettingsView, type Setting } from './accessibility-settings-view';
import { createChoiceApplier } from './choice-applier';

/** G1's `motion.limit.luminance-interval-min`, the interval of D-ACCFLASH, as the page has it. */
const LUMINANCE_INTERVAL = '--cc-motion-limit-luminance-interval-min';

/**
 * What `public/theme.js` offers: the only place that reads, keeps and applies the choices
 * (ADR-0010). Without it, which only happens if the script did not run first, it throws
 * `ACCESSIBILITY_PREFERENCES_MISSING`.
 */
function preferencesOfThePage(): AccessibilityPreferences {
  const preferences = window.cocottaAccessibility;
  if (preferences === undefined) throw new CodedError(CODES.ACCESSIBILITY_PREFERENCES_MISSING);
  return preferences;
}

interface AccessibilitySettingsContainerProps {
  /**
   * Hears each set of choices once the sheet applies it, after the interval of D-ACCFLASH, so that
   * it reaches the account (D-ACCSYNC, `features/accessibility-sync`).
   */
  onApplied?: ((choices: AccessibilityChoices) => void) | undefined;
}

/**
 * The header button «Accesibilidad» and the settings sheet that it opens (G2 § 14, D-ACCENTRY and
 * D-ACCSHEET). Each choice goes through `window.cocottaAccessibility.save`, so the rule that turns
 * choices into the attributes of the page has one implementation, and applies at once, but for a
 * theme or a contrast within `motion.limit.luminance-interval-min` of the last one (D-ACCFLASH).
 * When the sheet closes, the focus goes back to the button. Choices that the page got from elsewhere,
 * another tab or the account at sign-in, show when the sheet opens; those of another tab also show
 * at once while it is open, through the `storage` event of `theme.js`. A sign-in never happens with
 * the sheet open, because it is modal.
 * It holds the state, and leaves what is on screen to `IconButton` and the view (ADR-0004).
 */
export function AccessibilitySettingsContainer({ onApplied }: AccessibilitySettingsContainerProps) {
  /** The listener of the page, read when a choice applies, which may be after an interval. */
  const appliedListener = useRef(onApplied);
  useEffect(() => {
    appliedListener.current = onApplied;
  }, [onApplied]);
  const [{ preferences, initial, applier }] = useState(() => {
    const page = preferencesOfThePage();
    const kept = page.read();
    return {
      preferences: page,
      initial: kept,
      applier: createChoiceApplier(
        kept,
        (choices) => {
          page.save(choices);
          appliedListener.current?.(choices);
        },
        () => durationToken(document.documentElement, LUMINANCE_INTERVAL),
      ),
    };
  });
  const [choices, setChoices] = useState(initial);
  /** The choices as the last press left them, also before React renders them. */
  const latest = useRef(initial);

  /** Takes what the page has now, if another place applied it (`ChoiceApplier.adopt`). */
  const [refresh] = useState(() => () => {
    const kept = preferences.read();
    if (!applier.adopt(kept)) return;
    latest.current = kept;
    setChoices(kept);
  });
  useEffect(() => preferences.subscribe(refresh), [preferences, refresh]);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // A theme still waiting for its interval is the person's last choice: it is not lost.
  useEffect(
    () => () => {
      applier.flush();
    },
    [applier],
  );

  // The sheet gives the focus back to what had it, but a browser such as Safari does not give the
  // focus to a button on a click, so the button takes it back itself (D-SHEETFOCUS).
  useEffect(() => {
    if (wasOpen.current && !open) button.current?.focus();
    wasOpen.current = open;
  }, [open]);

  function change<Name extends Setting>(setting: Name, value: AccessibilityChoices[Name]) {
    const next: AccessibilityChoices = { ...latest.current, [setting]: value };
    latest.current = next;
    setChoices(next);
    applier.choose(next);
    // G2 § 14: a new size is not announced apart, as the reader already says the chosen option,
    // and after the text reflows, the option with the focus stays in sight within the sheet.
    if (setting === 'textScale') document.activeElement?.scrollIntoView({ block: 'nearest' });
  }

  return (
    <>
      <IconButton
        ref={button}
        name="accessibility"
        labelId="accesibilidad.abrir"
        onClick={() => {
          refresh();
          setOpen(true);
        }}
      />
      <AccessibilitySettingsView
        open={open}
        choices={choices}
        onChange={change}
        onClose={() => {
          setOpen(false);
        }}
      />
    </>
  );
}
