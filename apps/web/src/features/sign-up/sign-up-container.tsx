import { useRef, useState } from 'react';
import { useLocation } from 'wouter';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSessionActions } from '../../shared/session/session-provider';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { SIGN_IN_PATH, typedEmailState, VERIFY_EMAIL_PATH } from '../sign-in/return-path';
import { deviceZone } from './device-zone';
import {
  createAccount,
  type SignUpErrorId,
  type SignUpFieldErrors,
  type SignUpForm,
} from './sign-up';
import type { AccessibilitySync } from '../accessibility-sync/accessibility-sync';
import { SignUpView } from './sign-up-view';

interface SignUpContainerProps {
  /** The API client of the page. Nobody is signed in on c4, so the sign-up carries no token. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
  /** The choices of ACC-1 with the account (D-ACCSYNC). Absent where nothing syncs them. */
  accessibilitySync?: Pick<AccessibilitySync, 'signedIn'> | undefined;
  /**
   * Holds the route while it creates the account, so that the session it opens does not send the
   * screen away before it has asked for the first email (`GuestRoute` of `app/route-guard.tsx`).
   */
  holdRoute: (held: boolean) => void;
}

interface Screen {
  sending: boolean;
  errorId?: SignUpErrorId;
  fieldErrors?: SignUpFieldErrors;
}

/**
 * The sign-up, c4 (G2 § 15), which leaves everything on screen to the view (ADR-0004). It reads the
 * zone of the device once, while it mounts, so that the note does not change under the person's
 * hands (D-TZ), and sends it with the form. Once the account exists and is signed in, it goes to c7,
 * in the place of c4 in the history (G2 § 15, «El recorrido»). If the account exists but signing in
 * failed, it goes to c1 instead, with the email written in the state of the history, never in the
 * address, so that the person signs in there and goes on to c7 (D-SIGNUPAFTER201).
 */
export function SignUpContainer({
  client,
  reportError,
  accessibilitySync,
  holdRoute,
}: SignUpContainerProps) {
  const session = useSessionActions();
  const [, navigate] = useLocation();
  const [zone] = useState(deviceZone);
  const [screen, setScreen] = useState<Screen>({ sending: false });
  // A second press, or Enter in a field, while it creates the account sends nothing (G2 § 15). A
  // ref, and not the state, so that two presses before the page renders again still send once.
  const creating = useRef(false);
  // D-SIGNUPLOSTRESPONSE: an earlier send got no answer, which may have been lost after the API
  // created the account. It stays so while the screen is open, also after Identity Platform refuses
  // what is written: that may not be what the lost send carried, whose password nothing keeps
  // (D-SIGNUPPASS). Nothing of what was written is kept.
  const answerLost = useRef(false);
  const onScreen = useOnScreen();

  async function signUp(form: SignUpForm) {
    if (creating.current) return;
    creating.current = true;
    holdRoute(true);
    setScreen({ sending: true });

    const outcome = await createAccount(
      { session, client, reportError, accessibility: accessibilitySync },
      form,
      zone.id,
      { afterLostAnswer: answerLost.current },
    );
    if (outcome.kind === 'error' && outcome.answerLost === true) answerLost.current = true;
    // The person left c4 while it created the account: the screen that closed sends them nowhere,
    // and has no state left to change.
    if (!onScreen.current) return;
    // The screen is leaving: it stays held, and sends nothing more. c4 leaves the history too, since
    // its code is spent and the form could only answer that it was used.
    if (outcome.kind === 'created') {
      navigate(VERIFY_EMAIL_PATH, { replace: true });
      return;
    }
    if (outcome.kind === 'created-signed-out') {
      navigate(SIGN_IN_PATH, { replace: true, state: typedEmailState(form.email) });
      return;
    }
    creating.current = false;
    setScreen(
      outcome.kind === 'error'
        ? { sending: false, errorId: outcome.errorId }
        : { sending: false, fieldErrors: outcome.errors },
    );
    holdRoute(false);
  }

  return (
    <SignUpView
      zone={zone}
      sending={screen.sending}
      errorId={screen.errorId}
      fieldErrors={screen.fieldErrors}
      onSubmit={(form) => {
        void signUp(form);
      }}
    />
  );
}
