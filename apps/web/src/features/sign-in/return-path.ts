// The way back after signing in (ADR-0012). A screen that needs a session sends whoever has none to
// c1 with the path to come back to, in the parameter `next` of the address, and c1 goes there once
// the person is in, as «Iniciar sesión otra vez» of c15 will (G2 § 15, «El recorrido»). Anyone can
// write that parameter, in a link to Cocotta, so c1 only takes a path of this app: never another
// site, or the sign-in screen would become an open redirect.

/** The address of c1, as in ADR-0012 (D-ROUTES). */
export const SIGN_IN_PATH = '/sign-in';

/**
 * The address of c7, «Revisa tu correo», the only screen of an account without its email verified
 * (D-PASSWORD): c1 and the guard of the routes send it there instead of the way back.
 */
export const VERIFY_EMAIL_PATH = '/verify-email';

const NEXT = 'next';

/** The address of c1 that comes back to `path`, a path of the app with its query and fragment. */
export function signInHref(path: string): string {
  if (path === '/') return SIGN_IN_PATH;
  return `${SIGN_IN_PATH}?${new URLSearchParams({ [NEXT]: path }).toString()}`;
}

/**
 * Whether `path` is a path of this app: one `/` and then anything but a second `/` or a `\`, which
 * browsers read as another site, and no control character (`\p{Cc}`). The URL parser drops tabs and
 * line breaks before it reads an address, so `/` and a tab and `/evil.example` would become
 * `//evil.example`.
 */
function isAppPath(path: string): boolean {
  return /^\/(?![/\\])/.test(path) && !/\p{Cc}/u.test(path);
}

/**
 * The path to come back to, from the query of c1 as wouter's `useSearch` gives it, or nothing if
 * there is none or it is not a path of this app.
 */
export function returnPathFrom(search: string): string | undefined {
  const next = new URLSearchParams(search).get(NEXT);
  return next !== null && isAppPath(next) ? next : undefined;
}
