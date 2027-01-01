import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';

/** How long a control that has just appeared ignores presses, and the most that it can add up to. */
const SETTLE_MS = 500;
const MOST_MS = 2000;

/**
 * Keeps the second tap of a double one from acting on what the first has just put there, such as
 * «Deshacer» where «Marcar como cocinada» was (S8 of M5). Call `start` when the controls change, and act
 * on a press only if `allows` says so. It counts from the change, from the end of a scroll that was
 * going on, or from the last press that it ignored. Nothing shows it.
 *
 * With `arrival`, the part of the screen where the person is, it also starts each time that it changes.
 */
export function usePressGuard(arrival?: string) {
  const ignores = useRef({ until: 0, atMost: 0 });

  function start() {
    const now = performance.now();
    ignores.current = { until: now + SETTLE_MS, atMost: now + MOST_MS };
  }

  function extend() {
    const { until, atMost } = ignores.current;
    const now = performance.now();
    if (now >= until) return false;
    ignores.current.until = Math.min(now + SETTLE_MS, atMost);
    return true;
  }

  useEffect(() => {
    window.addEventListener('scroll', extend, { passive: true });
    return () => {
      window.removeEventListener('scroll', extend);
    };
  }, []);

  useLayoutEffect(() => {
    if (arrival !== undefined) start();
  }, [arrival]);

  return { start, allows: () => !extend() };
}

/** For the `onKeyDown` around those controls: Enter held down presses a button again and again. */
export function ignoreHeldKey(event: KeyboardEvent) {
  if (event.repeat && event.key === 'Enter') event.preventDefault();
}
