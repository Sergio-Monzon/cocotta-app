import { useLayoutEffect, type RefObject } from 'react';

import { forgetListPlace, listPlace } from './list-place';
import { recipeHref } from './recipe-routes';

/**
 * Whoever comes back to `list` from one of its recipes finds the focus on it, which also brings it on
 * screen. The list notes which one with `keepListPlace`, just before it opens.
 */
export function useListReturn(list: RefObject<HTMLElement | null>): void {
  // Not only when it mounts: coming back before the screen of the recipe has loaded, React only shows the
  // list again, which it had hidden, and runs this effect once more.
  useLayoutEffect(() => {
    const opened = listPlace()?.opened;
    if (opened === undefined) return;
    const recipe = [...(list.current?.querySelectorAll('a') ?? [])].find(
      (link) => link.getAttribute('href') === recipeHref(opened),
    );
    // It may be of the other block of the home page.
    if (recipe === undefined) return;
    forgetListPlace();
    // Only from where a change of screen leaves it, never from where the person took it.
    const { activeElement } = document;
    if (activeElement !== document.body && activeElement?.tagName !== 'H1') return;
    recipe.focus();
  }, [list]);
}
