import { useEffect, useRef, type RefObject } from 'react';

/**
 * Whether the screen that calls it is still on the page, for what it does after a wait, such as
 * signing in: once the person has left, the screen changes no state of its own and sends nobody
 * anywhere. A ref, read after the wait. `StrictMode` mounts every screen twice, and its effect sets
 * it again the second time.
 */
export function useOnScreen(): RefObject<boolean> {
  const onScreen = useRef(false);
  useEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
    };
  }, []);
  return onScreen;
}
