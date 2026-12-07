import type { AccessibilityChoices } from '../../shared/preferences/accessibility-preferences';

/** What the settings sheet does with each choice that a person makes. */
export interface ChoiceApplier {
  /** Applies the choices now or, for a theme or a contrast within the interval, when it ends. */
  choose(choices: AccessibilityChoices): void;
  /** Applies at once what is still waiting, and waits no longer: the sheet is leaving the page. */
  flush(): void;
  /**
   * Another place applied `choices` on the page: another tab, or the account at sign-in (D-ACCSYNC).
   * If they are not what this applier applied last, it takes them as applied and as chosen, saves
   * nothing, and lets a running interval go on, so D-ACCFLASH still holds. Returns whether it took
   * them; if not, a theme or a contrast that waits for its interval is still the last choice.
   */
  adopt(choices: AccessibilityChoices): boolean;
}

/** Whether two sets of choices give the screen the same luminance: the same theme and contrast. */
const sameLuminance = (one: AccessibilityChoices, other: AccessibilityChoices) =>
  one.theme === other.theme && one.contrast === other.contrast;

const sameChoices = (one: AccessibilityChoices, other: AccessibilityChoices) =>
  sameLuminance(one, other) && one.motion === other.motion && one.textScale === other.textScale;

/**
 * D-ACCFLASH (PO, 23/11/2026): a theme or a contrast changes the luminance of the whole screen, and
 * an arrow key held down in a radio group goes round it again and again (G2 § 14). So they apply at
 * most once every `interval`, which is `motion.limit.luminance-interval-min`: the first change at
 * once and, if more arrive within the interval, the last one chosen when it ends, which starts a new
 * interval. Text size and motion do not change the luminance, so they always apply at once, with the
 * theme and the contrast that are applied. `initial` is what the page already has; `save` keeps and
 * applies, as `window.cocottaAccessibility.save` does.
 */
export function createChoiceApplier(
  initial: AccessibilityChoices,
  save: (choices: AccessibilityChoices) => void,
  interval: () => number,
): ChoiceApplier {
  let applied = initial;
  let latest = initial;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const apply = (choices: AccessibilityChoices) => {
    applied = choices;
    save(choices);
  };
  /** What is applied, with the theme and the contrast chosen last. */
  const withLatestLuminance = () => ({
    ...applied,
    theme: latest.theme,
    contrast: latest.contrast,
  });

  function startInterval() {
    timer = setTimeout(endInterval, interval());
  }

  function endInterval() {
    timer = undefined;
    if (sameLuminance(latest, applied)) return;
    apply(withLatestLuminance());
    startInterval();
  }

  return {
    choose(choices) {
      latest = choices;
      if (sameLuminance(choices, applied) || timer !== undefined) {
        const now = { ...applied, textScale: choices.textScale, motion: choices.motion };
        if (now.textScale !== applied.textScale || now.motion !== applied.motion) apply(now);
        return;
      }
      apply(choices);
      startInterval();
    },
    flush() {
      if (timer === undefined) return;
      clearTimeout(timer);
      timer = undefined;
      if (!sameLuminance(latest, applied)) apply(withLatestLuminance());
    },
    adopt(choices) {
      if (sameChoices(choices, applied)) return false;
      applied = choices;
      latest = choices;
      return true;
    },
  };
}
