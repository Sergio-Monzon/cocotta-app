import { Fragment, useState, type ReactNode } from 'react';
import { Redirect, useLocation, useSearch } from 'wouter';

import {
  AUTH_ACTION_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
  signInHref,
  VERIFY_EMAIL_PATH,
} from '../features/sign-in/return-path';
import { useSession, useSessionActions } from '../shared/session/session-provider';

// The guard of the routes (ADR-0011 and ADR-0012). It decides from the session of the page alone,
// never from the API: the API guards its own endpoints, and this only chooses what the page shows.
// Each redirection takes the place of the address in the history, so that «Atrás» never comes back
// to a page that would send the person away again.

interface RequireSessionProps {
  /** What shows without a session instead of going to c1, for a tab (s1 of M4). */
  signedOut?: ReactNode;
  children: ReactNode;
}

/**
 * A screen that needs a session. Until the page knows the session, it shows nothing and goes
 * nowhere: the person may be signed in, so the sign-in screen must not flash. Without a session, it
 * sends the person to c1, with the way back; with one, it shows the screen. Where an account without
 * its email verified goes (D-PASSWORD) is not decided here, but once for every route, by
 * `UnverifiedEmailGate`.
 *
 * Another person gets the screen from its start, so that nobody sees, or saves as their own, what the
 * one before them was writing.
 */
export function RequireSession({ signedOut, children }: RequireSessionProps) {
  const session = useSession();
  const { accountId } = useSessionActions();
  const [path] = useLocation();
  const search = useSearch();

  if (session.status === 'unknown') return null;
  if (session.status === 'signed-out') {
    if (signedOut !== undefined) return signedOut;
    return <Redirect to={signInHref(search === '' ? path : `${path}?${search}`)} replace />;
  }
  return <Fragment key={accountId()}>{children}</Fragment>;
}

/** Keeps the screen of a `GuestRoute` while `held` is true, also once someone is signed in. */
export type HoldRoute = (held: boolean) => void;

interface GuestRouteProps {
  /** The screen, which receives how to hold the route while it signs in. */
  children: (hold: HoldRoute) => ReactNode;
}

/**
 * A screen for whoever has no session, as c1. Until the page knows the session, it shows nothing;
 * whoever arrives signed in goes home. The screen holds the route while it signs in: the session
 * opens before the screen has asked the API for the account (`GET /me`), and the screen itself
 * decides where the person goes, or signs them out again.
 */
export function GuestRoute({ children }: GuestRouteProps) {
  const session = useSession();
  const [held, hold] = useState(false);

  if (session.status === 'unknown') return null;
  if (session.status === 'signed-in' && !held) return <Redirect to="/" replace />;
  return children(hold);
}

/** Where an account without its email verified may be: c7, c1, c4 and c9 (ADR-0012). */
const UNVERIFIED_MAY_SEE: ReadonlySet<string> = new Set([
  VERIFY_EMAIL_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
  AUTH_ACTION_PATH,
]);

/**
 * An account whose email is not verified only sees c7 (D-PASSWORD). Around every route, so that no
 * screen has to remember it: from any other address, the public home page and an address that the
 * app does not know included, it sends the account to c7, in place of that address. It decides
 * while it renders, so the screen it replaces never mounts, not even for one paint.
 *
 * c1 keeps its own rule: it holds its route while it signs in, and sends the person on itself;
 * whoever arrives there already signed in goes home, and from there to c7. c4 has the same hold, and
 * needs this exception: it creates the account and signs it in before it asks for the first
 * verification email, so the session it opens has its address unverified until the screen finishes
 * (T11.3). c9, the page of
 * the link of an email, is the other exception: the link opens in the browser where the account may
 * be signed in and still unverified, and c9 needs no session. While the page does not know the
 * session, the screens show as they would: the home page is public and does not wait for the SDK
 * (ADR-0011), and a screen with a session shows nothing yet (`RequireSession`).
 */
export function UnverifiedEmailGate({ children }: { children: ReactNode }) {
  const session = useSession();
  const [path] = useLocation();
  const unverified = session.status === 'signed-in' && !session.emailVerified;
  if (unverified && !UNVERIFIED_MAY_SEE.has(path)) {
    return <Redirect to={VERIFY_EMAIL_PATH} replace />;
  }
  return children;
}

interface ExpiredSessionGateProps {
  /** c15, «Tu sesión ha caducado», which takes the place of the content (G2 § 15). */
  expired: ReactNode;
  /** The screens of the page. */
  children: ReactNode;
}

/**
 * Shows c15 in place of the screens while the API refuses the session of the person still signed
 * in (`expired`, ADR-0011), on any address, without changing it; the header stays. Never on c1: the
 * session is only refused there while c1 holds its route to sign in, as when `GET /me` answers 401
 * `ACCOUNT_NOT_FOUND`, and c1 signs out again right after. c15 signs out before it sends the person
 * to c1, so `GuestRoute` never finds a refused session to send home. Never on c9 either: the link of
 * an email works with Identity Platform alone, whatever the API thinks of the session open here.
 */
export function ExpiredSessionGate({ expired, children }: ExpiredSessionGateProps) {
  const session = useSession();
  const [path] = useLocation();
  const refused =
    session.status === 'signed-in' &&
    session.expired &&
    path !== SIGN_IN_PATH &&
    path !== AUTH_ACTION_PATH;
  return refused ? expired : children;
}
