// The way back after signing in (ADR-0012). A screen that needs a session sends whoever has none to
// c1 with the path to come back to, in the parameter `next` of the address, and c1 goes there once
// the person is in, as «Iniciar sesión otra vez» of c15 will (G2 § 15, «El recorrido»). Anyone can
// write that parameter, in a link to Cocotta, so c1 only takes a path of this app: never another
// site, or the sign-in screen would become an open redirect.

/** The address of c1, as in ADR-0012 (D-ROUTES). */
export const SIGN_IN_PATH = '/sign-in';

/**
 * The address of c4, «Crea tu cuenta» (D-SIGNUPROUTE, ADR-0012), which «¿Tienes una invitación? Crea
 * tu cuenta» opens from c1, for whoever has no session.
 */
export const SIGN_UP_PATH = '/sign-up';

/**
 * The address of c7, «Revisa tu correo», the only screen of an account without its email verified
 * (D-PASSWORD): c1 and the guard of the routes send it there instead of the way back.
 */
export const VERIFY_EMAIL_PATH = '/verify-email';

/**
 * The address of c10, Perfil › Ajustes (D-SETTINGSMIN), which «Perfil» opens from the header. T12
 * adds the rest of its sections.
 */
export const SETTINGS_PATH = '/settings';

/**
 * The address of c8, «Restablecer la contraseña» (D-ROUTES), which «¿Olvidaste tu contraseña?» opens
 * from c1, for whoever has no session.
 */
export const RESET_PASSWORD_PATH = '/reset-password';

/**
 * The address of c9, «El enlace del correo» (D-ROUTES), where the link of each email of Identity
 * Platform leads, with or without a session, verified or not (ADR-0011).
 */
export const AUTH_ACTION_PATH = '/auth/action';

/**
 * The address of 17a, «¿Cómo sueles cocinar?» (D-ONBOARDINGROUTE), for an account whose email is
 * verified. c7, «Continuar» of c9 and c1 send there an account whose question has no answer yet.
 */
export const ONBOARDING_PATH = '/onboarding';

const NEXT = 'next';

/**
 * The state of the history with which c1 opens after the person signed out on this device (G2 § 15,
 * c1; D-AUTHEXTRA), so that c1 says «Info: has cerrado la sesión en este dispositivo.». It travels in
 * the history and not in the address, which never carries anything about a person (ADR-0012).
 */
export const SIGNED_OUT_STATE = Object.freeze({ cocotta: 'signed-out' });

/**
 * The state of the history with which c1 opens after the account was deleted (G2 § 15, c1; D-DELETE),
 * so that c1 says «Info: hemos borrado tu cuenta.». In the history and not in the address, as
 * `SIGNED_OUT_STATE`.
 */
export const ACCOUNT_DELETED_STATE = Object.freeze({ cocotta: 'account-deleted' });

/**
 * The state of the history with which c1 opens from a recipe that is not available, which may be the
 * person's own: c1 says that signing in is to find out (n2 of M4).
 */
export const CHECK_RECIPE_STATE = Object.freeze({ cocotta: 'check-recipe' });

/** The same, from a collection that is not available. */
export const CHECK_COLLECTION_STATE = Object.freeze({ cocotta: 'check-collection' });

/** Whether the state of the history carries the mark `cocotta` of one of the states above. */
function marked(state: unknown, mark: string): boolean {
  return (
    typeof state === 'object' && state !== null && 'cocotta' in state && state.cocotta === mark
  );
}

/** Whether c1 opens after the person signed out on this device, from the state of the history. */
export function arrivedSignedOut(state: unknown): boolean {
  return marked(state, SIGNED_OUT_STATE.cocotta);
}

/** Whether c1 opens after the account of the person was deleted, from the state of the history. */
export function arrivedAccountDeleted(state: unknown): boolean {
  return marked(state, ACCOUNT_DELETED_STATE.cocotta);
}

/** What the person signs in to look for, if c1 opens from something that is not available. */
export function arrivedToCheck(state: unknown): 'recipe' | 'collection' | undefined {
  if (marked(state, CHECK_RECIPE_STATE.cocotta)) return 'recipe';
  return marked(state, CHECK_COLLECTION_STATE.cocotta) ? 'collection' : undefined;
}

const TYPED_EMAIL = 'typed-email';

/**
 * The state of the history with which c8 opens from «¿Olvidaste tu contraseña?» of c1: the email
 * written there, so that c8 does not ask for it again (G2 § 15, WCAG 3.3.7). In the history and
 * never in the address (ADR-0012). Nothing, when nothing was written.
 */
export function typedEmailState(email: string): { cocotta: string; email: string } | null {
  return email === '' ? null : { cocotta: TYPED_EMAIL, email };
}

/** The email written on c1, from the state of the history of c8, or nothing. */
export function typedEmailFrom(state: unknown): string | undefined {
  if (typeof state !== 'object' || state === null) return undefined;
  if (!('cocotta' in state) || state.cocotta !== TYPED_EMAIL || !('email' in state)) {
    return undefined;
  }
  return typeof state.email === 'string' && state.email !== '' ? state.email : undefined;
}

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
