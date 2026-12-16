import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createChoiceApplier } from '../../../src/features/accessibility-settings/choice-applier';
import type { AccessibilityChoices } from '../../../src/shared/preferences/accessibility-preferences';

/** `motion.limit.luminance-interval-min`, as these tests hand it over. Not G1's value on purpose. */
const INTERVAL = 500;

const SYSTEM: AccessibilityChoices = {
  theme: 'system',
  contrast: 'system',
  motion: 'system',
  textScale: 1,
};

function applier(initial = SYSTEM) {
  const save = vi.fn<(choices: AccessibilityChoices) => void>();
  const interval = vi.fn(() => INTERVAL);
  return { save, interval, applier: createChoiceApplier(initial, save, interval) };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

// D-ACCFLASH (PO, 23/11/2026): theme and contrast change the luminance of the whole screen, so
// they apply at most once every `motion.limit.luminance-interval-min`. The first change applies at
// once; the last one chosen within the interval applies when it ends. Size and motion apply at once.
describe('createChoiceApplier', () => {
  it('applies a change of theme at once', () => {
    const { save, applier: choices } = applier();

    choices.choose({ ...SYSTEM, theme: 'dark' });

    expect(save).toHaveBeenCalledExactlyOnceWith({ ...SYSTEM, theme: 'dark' });
  });

  it('keeps the changes of theme and contrast within the interval, and applies the last one when it ends', () => {
    const { save, applier: choices } = applier();

    choices.choose({ ...SYSTEM, theme: 'light' });
    choices.choose({ ...SYSTEM, theme: 'dark' });
    choices.choose({ ...SYSTEM, theme: 'dark', contrast: 'more' });
    expect(save).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(INTERVAL - 1);
    expect(save).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);

    expect(save.mock.calls).toEqual([
      [{ ...SYSTEM, theme: 'light' }],
      [{ ...SYSTEM, theme: 'dark', contrast: 'more' }],
    ]);
  });

  it('starts another interval after the change that it applies when one ends', () => {
    const { save, applier: choices } = applier();

    choices.choose({ ...SYSTEM, theme: 'light' });
    choices.choose({ ...SYSTEM, theme: 'dark' });
    vi.advanceTimersByTime(INTERVAL);
    choices.choose({ ...SYSTEM, theme: 'light' });
    expect(save).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(INTERVAL);

    expect(save).toHaveBeenLastCalledWith({ ...SYSTEM, theme: 'light' });
    expect(save).toHaveBeenCalledTimes(3);
  });

  it('applies nothing when the interval ends on what is already applied', () => {
    const { save, applier: choices } = applier();

    choices.choose({ ...SYSTEM, theme: 'light' });
    choices.choose({ ...SYSTEM, theme: 'dark' });
    choices.choose({ ...SYSTEM, theme: 'light' });
    vi.advanceTimersByTime(INTERVAL * 3);

    expect(save).toHaveBeenCalledExactlyOnceWith({ ...SYSTEM, theme: 'light' });
  });

  it('applies a new change of theme at once once a quiet interval has passed', () => {
    const { save, applier: choices } = applier();

    choices.choose({ ...SYSTEM, theme: 'light' });
    vi.advanceTimersByTime(INTERVAL);
    choices.choose({ ...SYSTEM, theme: 'dark' });

    expect(save).toHaveBeenLastCalledWith({ ...SYSTEM, theme: 'dark' });
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('applies text size and motion at once, also within the interval, keeping the applied theme', () => {
    const { save, applier: choices } = applier();

    choices.choose({ ...SYSTEM, textScale: 1.5 });
    choices.choose({ ...SYSTEM, textScale: 1.5, theme: 'dark' });
    choices.choose({ ...SYSTEM, textScale: 1.5, theme: 'light' });
    choices.choose({ ...SYSTEM, textScale: 2, theme: 'light', motion: 'reduce' });

    expect(save.mock.calls).toEqual([
      [{ ...SYSTEM, textScale: 1.5 }],
      [{ ...SYSTEM, textScale: 1.5, theme: 'dark' }],
      [{ ...SYSTEM, textScale: 2, theme: 'dark', motion: 'reduce' }],
    ]);
    vi.advanceTimersByTime(INTERVAL);
    expect(save).toHaveBeenLastCalledWith({
      ...SYSTEM,
      textScale: 2,
      theme: 'light',
      motion: 'reduce',
    });
  });

  it('reads the interval from what it is handed, each time an interval starts', () => {
    const { interval, applier: choices } = applier();

    choices.choose({ ...SYSTEM, textScale: 2 });
    expect(interval).not.toHaveBeenCalled();
    choices.choose({ ...SYSTEM, textScale: 2, contrast: 'more' });

    expect(interval).toHaveBeenCalledOnce();
  });

  it('starts from the choices that are already applied', () => {
    const { save, applier: choices } = applier({ ...SYSTEM, theme: 'dark' });

    choices.choose({ ...SYSTEM, theme: 'dark', motion: 'full' });

    expect(save).toHaveBeenCalledExactlyOnceWith({ ...SYSTEM, theme: 'dark', motion: 'full' });
  });

  it('applies what is still waiting at once when it is flushed, and then waits for nothing', () => {
    const { save, applier: choices } = applier();

    choices.choose({ ...SYSTEM, theme: 'light' });
    choices.choose({ ...SYSTEM, theme: 'dark' });
    choices.flush();

    expect(save).toHaveBeenLastCalledWith({ ...SYSTEM, theme: 'dark' });
    vi.advanceTimersByTime(INTERVAL * 2);
    expect(save).toHaveBeenCalledTimes(2);
    choices.flush();
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('flushes nothing when nothing is waiting', () => {
    const { save, applier: choices } = applier();

    choices.choose({ ...SYSTEM, theme: 'light' });
    choices.flush();

    expect(save).toHaveBeenCalledOnce();
  });

  // D-ACCSYNC and the `storage` event: the account at sign-in, or another tab, applies choices on
  // the page without the sheet. The sheet takes them as its own, and D-ACCFLASH still holds.
  describe('with choices that another place applied', () => {
    it('takes them as applied, saving nothing, and builds the next change on them', () => {
      const { save, applier: choices } = applier();
      const elsewhere = { ...SYSTEM, theme: 'dark', textScale: 2 } as const;

      expect(choices.adopt(elsewhere)).toBe(true);
      expect(save).not.toHaveBeenCalled();

      choices.choose({ ...elsewhere, motion: 'reduce' });
      expect(save).toHaveBeenCalledExactlyOnceWith({ ...elsewhere, motion: 'reduce' });
    });

    it('keeps the interval of the last theme that it applied', () => {
      const { save, applier: choices } = applier();
      choices.choose({ ...SYSTEM, theme: 'dark' });

      choices.adopt({ ...SYSTEM, theme: 'light' });
      choices.choose({ ...SYSTEM, theme: 'dark' });
      expect(save).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(INTERVAL);
      expect(save).toHaveBeenLastCalledWith({ ...SYSTEM, theme: 'dark' });
    });

    it('keeps a theme that waits for its interval when the page has what it applied', () => {
      const { save, applier: choices } = applier();
      choices.choose({ ...SYSTEM, theme: 'dark' });
      choices.choose({ ...SYSTEM, theme: 'light' });

      expect(choices.adopt({ ...SYSTEM, theme: 'dark' })).toBe(false);

      vi.advanceTimersByTime(INTERVAL);
      expect(save).toHaveBeenLastCalledWith({ ...SYSTEM, theme: 'light' });
    });
  });
});
