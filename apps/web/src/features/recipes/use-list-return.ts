import { useLayoutEffect, type RefObject } from 'react';

import { forgetListPlace, listPlace } from './list-place';
import { recipeHref } from './recipe-routes';

/**
 * Whoever comes back to `list` from one of its recipes finds the focus on it, which also brings it on
 * screen. A list of something else, such as collections, says with `hrefOf` what address each one has. The list notes which one with `keepListPlace`, just before it opens.
 */
export function useListReturn(
  list: RefObject<HTMLElement | null>,
  hrefOf: (id: string) => string = recipeHref,
): void {
  // Not only when it mounts: coming back before the screen of the recipe has loaded, React only shows the
  // list again, which it had hidden, and runs this effect once more.
  useLayoutEffect(() => {
    const opened = listPlace()?.opened;
    if (opened === undefined) return;
    const link = [...(list.current?.querySelectorAll('a') ?? [])].find(
      (one) => one.getAttribute('href') === hrefOf(opened),
    );
    // It may be of the other list of the page.
    if (link === undefined) return;
    forgetListPlace();
    // Only from where a change of screen leaves it, never from where the person took it.
    const { activeElement } = document;
    if (activeElement !== document.body && activeElement?.tagName !== 'H1') return;
    link.focus();
  }, [list, hrefOf]);
}
