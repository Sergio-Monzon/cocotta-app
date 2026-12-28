/** How long to wait at most: the lists of the home page need the API, which can be asleep. */
const DEADLINE_MS = 3000;

/** How long the browser has to bring nothing for the photos of the home page to be here. */
const QUIET_MS = 500;

/** Resolves when the browser says that the page has loaded, or at once if it already did. */
function documentLoaded(): Promise<unknown> {
  return new Promise((resolve) => {
    if (document.readyState === 'complete') resolve(undefined);
    else window.addEventListener('load', resolve, { once: true });
  });
}

/**
 * Resolves when the person starts doing something, which may need what waits. A screen reader may send a
 * click alone.
 */
function personActs(): Promise<unknown> {
  return new Promise((resolve) => {
    for (const type of ['pointerdown', 'keydown', 'click']) {
      window.addEventListener(type, resolve, { once: true, capture: true });
    }
  });
}

/** Resolves once no file has arrived for a while. */
function quiet(): Promise<void> {
  return new Promise((resolve) => {
    const observer = new PerformanceObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(done, QUIET_MS);
    });
    const done = () => {
      observer.disconnect();
      resolve();
    };
    let timer = setTimeout(done, QUIET_MS);
    observer.observe({ type: 'resource' });
  });
}

/** The lists that `theme.js` asked for, and the photos that come with them. */
async function homeLoaded(): Promise<void> {
  if (window.cocottaEarlyLists === undefined) return;
  await window.cocottaEarlyLists;
  await quiet();
}

/**
 * Resolves once the page has what it starts with: its files and, on the home page, its lists and their
 * photos. It does not wait any longer once the person does something, or after a while. What the first
 * screen does not need waits for it, so that it does not compete with what the screen shows (ADR-0007).
 */
export function pageLoaded(): Promise<unknown> {
  return Promise.race([
    documentLoaded().then(homeLoaded),
    personActs(),
    new Promise((resolve) => {
      setTimeout(resolve, DEADLINE_MS);
    }),
  ]);
}
