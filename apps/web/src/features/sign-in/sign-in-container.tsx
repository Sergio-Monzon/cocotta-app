import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSessionActions } from '../../shared/session/session-provider';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import type { AccessibilitySync } from '../accessibility-sync/accessibility-sync';
import {
  arrivedAccountDeleted,
  arrivedSignedOut,
  arrivedToCheckRecipe,
  ONBOARDING_PATH,
  RESET_PASSWORD_PATH,
  returnPathFrom,
  SIGN_IN_PATH,
  typedEmailFrom,
  typedEmailState,
  VERIFY_EMAIL_PATH,
} from './return-path';
import { signInToAccount, type Credentials, type SignInErrorId } from './sign-in';
import { SignInView, type SignInArrivalId } from './sign-in-view';

interface SignInContainerProps {
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
  /** The choices of ACC-1 with the account (D-ACCSYNC). Absent where nothing syncs them. */
  accessibilitySync?: Pick<AccessibilitySync, 'signedIn'> | undefined;
  /**
   * Holds the route while it signs in, so that the session it opens does not send the screen away
   * before it has asked the API for the account (`GuestRoute` of `app/route-guard.tsx`).
   */
  holdRoute: (held: boolean) => void;
}

interface Screen {
  sending: boolean;
  errorId?: SignInErrorId;
}

/** What c1 says of how the person arrived, from the state of the history, or nothing. */
function arrivalOf(state: unknown): SignInArrivalId | undefined {
  if (arrivedSignedOut(state)) return 'sesion.cerrada';
  if (arrivedAccountDeleted(state)) return 'cuenta.borrada';
  return undefined;
}

/** Where an account goes once it is in: c7, 17a, the way back or home, in that order. */
function landing(account: { emailVerified: boolean; onboarded: boolean }, search: string): string {
  if (!account.emailVerified) return VERIFY_EMAIL_PATH;
  if (!account.onboarded) return ONBOARDING_PATH;
  return returnPathFrom(search) ?? '/';
}

/**
 * Signs in, and leaves everything on screen to the view (ADR-0004). Once in, the person goes where
 * the way back says, or home; an account without its email verified goes to c7, and one whose
 * question of onboarding has no answer goes to 17a instead of the way back, which 17a does not keep
 * (G2 § 15, «El recorrido»; D-ONBOARDING). Each step takes the place of c1 in the history.
 */
export function SignInContainer({
  client,
  reportError,
  accessibilitySync,
  holdRoute,
}: SignInContainerProps) {
  const session = useSessionActions();
  const [, navigate] = useLocation();
  const search = useSearch();
  const [screen, setScreen] = useState<Screen>({ sending: false });
  // A second press, or Enter in a field, while it signs in sends nothing (c3). A ref, and not the
  // state, so that two presses before the page renders again still send once.
  const signingIn = useRef(false);
  const onScreen = useOnScreen();
  // «Info: has cerrado la sesión…» when c1 opens after the person signed out (D-AUTHEXTRA), and
  // «Info: hemos borrado tu cuenta.» after the account was deleted (D-DELETE), from the state of the
  // history. After the first paint, so that the live region of the form is already on the page when
  // the message arrives, and a screen reader announces it (G2 § 0.5).
  const arrived = useHistoryState<unknown>();
  const arrival = arrivalOf(arrived);
  const [notice, setNotice] = useState<SignInArrivalId | undefined>(undefined);
  useEffect(() => {
    setNotice(arrival);
  }, [arrival]);
  // D-SIGNUPAFTER201 (WCAG 3.3.7): the email written on c4, which created the account and could not
  // sign it in, from the state of the history, as the text that the field starts with. Read once,
  // and then the entry of c1 lets it go, as c8 does, so that going back and forth brings it back no
  // more. Its address never had it, and keeps its way back.
  const [typed] = useState(() => typedEmailFrom(arrived));
  useEffect(() => {
    if (typed === undefined) return;
    navigate(search === '' ? SIGN_IN_PATH : `${SIGN_IN_PATH}?${search}`, { replace: true });
  }, [typed, navigate, search]);

  async function signIn(credentials: Credentials) {
    if (signingIn.current) return;
    signingIn.current = true;
    holdRoute(true);
    setScreen({ sending: true });

    const outcome = await signInToAccount(
      { session, client, reportError, accessibility: accessibilitySync },
      credentials,
    );
    // The person left c1 while it signed in, as with «Cocotta» in the header: the screen that
    // closed sends them nowhere, and has no state left to change.
    if (!onScreen.current) return;
    if (outcome.signedIn) {
      // The screen is leaving: it stays held, and sends nothing more.
      navigate(landing(outcome, search), { replace: true });
      return;
    }
    signingIn.current = false;
    setScreen({ sending: false, errorId: outcome.errorId });
    holdRoute(false);
  }

  return (
    <SignInView
      sending={screen.sending}
      errorId={screen.errorId}
      arrivalId={notice}
      checksRecipe={arrivedToCheckRecipe(arrived)}
      email={typed}
      onSubmit={(credentials) => {
        void signIn(credentials);
      }}
      // WCAG 3.3.7: c8 starts with the email written here, from the state of its history.
      onForgotPassword={(email) => {
        navigate(RESET_PASSWORD_PATH, { state: typedEmailState(email) });
      }}
    />
  );
}
