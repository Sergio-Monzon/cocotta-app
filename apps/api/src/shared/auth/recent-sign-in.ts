// What a recent sign-in is, for the routes marked `@RequireRecentSignIn()` (ADR-0011): only deleting
// the account. Plain TypeScript, with no NestJS, so the guard and its tests share one rule.

/**
 * 5 minutes (D-DELETERECENT, the PO, 8/12/2026). The screen that deletes the account asks for the
 * password just before it sends, so normal use always meets it. 1 minute could refuse a slow network
 * for no reason, and 15 had no practical advantage. Firebase asks for a recent sign-in to delete a
 * user, but does not say how recent (ADR-0011, «Sin comprobar»).
 */
export const RECENT_SIGN_IN_MS = 5 * 60 * 1000;

/**
 * Whether `signedInAt` is at most 5 minutes before `now`, the limit included. A sign-in a little
 * after `now` is recent too, up to the same 5 minutes: the clocks of Google and of the API may differ a
 * little, never that much. An instant that is not a number, as from a token with no `auth_time`, never is.
 */
export function signedInRecently(signedInAt: Date, now: Date): boolean {
  // The same margin both ways: a sign-in a little after the clock of the API is the clocks of
  // Google and the API differing, and one more than 5 minutes after is no recent sign-in.
  return Math.abs(now.getTime() - signedInAt.getTime()) <= RECENT_SIGN_IN_MS;
}
