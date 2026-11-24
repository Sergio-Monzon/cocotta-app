// What a component throws from an event handler, such as a click, never reaches the test that
// clicks: React reports it to the window, as an uncaught error. This collects those reports.

/** The errors that reach the window while `act` runs, kept from the console of jsdom. */
export function errorsWhile(act: () => void): unknown[] {
  const errors: unknown[] = [];
  const keep = (event: ErrorEvent) => {
    errors.push(event.error);
    event.preventDefault();
  };
  window.addEventListener('error', keep);
  try {
    act();
  } finally {
    window.removeEventListener('error', keep);
  }
  return errors;
}
