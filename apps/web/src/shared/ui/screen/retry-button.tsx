import { useLayoutEffect, useRef, type RefObject } from 'react';

import { Button } from '../atoms/button/button';

interface RetryButtonProps {
  /** It is trying again: it stays, for whoever pressed it with the keyboard. */
  inactive: boolean;
  /** What takes the focus once it goes away, instead of the title of the screen. */
  next?: RefObject<HTMLElement | null> | undefined;
  onClick: () => void;
}

/**
 * «Reintentar», which goes away once what failed arrives. If the focus is on it then, it goes to `next`
 * or to the title of the screen, its only `h1`, and never to the body, from where Tab starts the page
 * again.
 */
export function RetryButton({ inactive, next, onClick }: RetryButtonProps) {
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const itself = button.current;
    // React runs this before it takes the button out of the page.
    return () => {
      if (document.activeElement === itself)
        (next?.current ?? document.querySelector('h1'))?.focus();
    };
  }, [next]);
  return (
    <Button
      ref={button}
      variant="secondary"
      labelId="comun.reintentar"
      inactive={inactive}
      onClick={onClick}
    />
  );
}
