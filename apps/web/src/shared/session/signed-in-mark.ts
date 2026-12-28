// Whether someone is signed in on this device, as far as the page knows before the SDK arrives
// (ADR-0011). It says nothing of who, and nothing but what loads first depends on it: the session is
// always what the SDK says.
const KEY = 'cocotta.session';

/** Keeps or removes the mark, as the session changes. */
export function keepSignedInMark(signedIn: boolean): void {
  try {
    if (signedIn) window.localStorage.setItem(KEY, '1');
    else window.localStorage.removeItem(KEY);
  } catch {
    // A private window, or a full or blocked storage: `mayBeSignedIn` says what happens then.
  }
}

/** Whether it is worth waiting for the session. A storage that cannot be read does not say no. */
export function mayBeSignedIn(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== null;
  } catch {
    return true;
  }
}
