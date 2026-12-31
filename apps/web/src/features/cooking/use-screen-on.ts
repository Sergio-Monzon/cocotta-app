import { useEffect } from 'react';

/**
 * Keeps the screen of the phone on while `on` (S3 of M5), with the Screen Wake Lock API. The browser lets
 * it go each time that the page is hidden, so it is asked for again when the person comes back. A browser
 * that lacks it, or a phone that refuses it, as with little battery, only does what it always did: nothing
 * on screen promises more.
 */
export function useScreenOn(on: boolean): void {
  useEffect(() => {
    // Only a page over HTTPS has it.
    if (!on || !('wakeLock' in navigator)) return;
    let left = false;
    let lock: WakeLockSentinel | undefined;
    const letGo = (held: WakeLockSentinel | undefined) => {
      held?.release().catch(() => undefined);
    };
    async function ask() {
      if (document.visibilityState !== 'visible') return;
      try {
        const given = await navigator.wakeLock.request('screen');
        if (left) letGo(given);
        else lock = given;
      } catch {
        // Refused.
      }
    }
    const onVisibility = () => void ask();
    void ask();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      left = true;
      document.removeEventListener('visibilitychange', onVisibility);
      letGo(lock);
    };
  }, [on]);
}
