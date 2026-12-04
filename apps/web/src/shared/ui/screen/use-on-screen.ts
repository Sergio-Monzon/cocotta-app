import { useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * Whether the screen that calls it is still on the page, for what it does after a wait, such as
 * signing in: once the person has left, the screen changes no state of its own and sends nobody
 * anywhere. A ref, read after the wait.
 *
 * A layout effect, and not a plain one, because a screen can leave without unmounting. When the
 * person opens a screen that loads apart and has not arrived yet, `Suspense` shows its fallback and
 * keeps the screen that was open mounted but hidden: React disconnects its layout effects, and
 * leaves its plain effects running. So the ref is false while the screen is hidden, and true again
 * if it shows again. `StrictMode` mounts every screen twice, and its effect sets it again the second
 * time.
 */
export function useOnScreen(): RefObject<boolean> {
  const onScreen = useRef(false);
  useLayoutEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
    };
  }, []);
  return onScreen;
}
