/** Moves the page just enough to show an element, at once for whoever asked for less motion. */
export function bringIntoSight(element: Element | null) {
  const still = document.documentElement.dataset.motion === 'reduce';
  element?.scrollIntoView({ block: 'nearest', behavior: still ? 'instant' : 'smooth' });
}

/** Moves the page to its foot, where the buttons are with what they say. Nothing, when it all fits. */
export function goToTheFoot() {
  const still = document.documentElement.dataset.motion === 'reduce';
  window.scrollTo({
    top: document.documentElement.scrollHeight,
    behavior: still ? 'instant' : 'smooth',
  });
}
