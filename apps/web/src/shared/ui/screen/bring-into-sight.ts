/** Moves the page just enough to show an element, at once for whoever asked for less motion. */
export function bringIntoSight(element: Element | null) {
  const still = document.documentElement.dataset.motion === 'reduce';
  element?.scrollIntoView({ block: 'nearest', behavior: still ? 'instant' : 'smooth' });
}
