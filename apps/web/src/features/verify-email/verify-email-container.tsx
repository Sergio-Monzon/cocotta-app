import { useRef, useState } from 'react';
import { Redirect, useLocation } from 'wouter';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSession, useSessionActions } from '../../shared/session/session-provider';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { useSignOut } from '../session/use-sign-out';
import { SIGN_IN_PATH, SIGNED_OUT_STATE } from '../sign-in/return-path';
import { checkVerification, resendVerification, type VerifyEmailMessageId } from './verify-email';
import { VerifyEmailView } from './verify-email-view';

interface VerifyEmailContainerProps {
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

interface Screen {
  busy: boolean;
  messageId?: VerifyEmailMessageId | undefined;
}

/**
 * c7 at `/verify-email`, behind `RequireSession`, which lets an account in whatever its email says,
 * and leaves everything on screen to the view (ADR-0004). An account whose email is verified has
 * nothing to do here, and goes home in place of c7.
 *
 * Once «Ya lo verifiqué» is pressed, the screen holds: the SDK may say that the email is verified
 * before the API has answered, and only both together send the person on (D-PASSWORD). Onboarding,
 * after verifying, comes with T11: until then, home.
 */
export function VerifyEmailContainer({ client, reportError }: VerifyEmailContainerProps) {
  const session = useSession();
  const actions = useSessionActions();
  const [, navigate] = useLocation();
  const [screen, setScreen] = useState<Screen>({ busy: false });
  const [held, setHeld] = useState(false);
  // A second press, of either button, while one of them runs, does nothing (c3, as c1).
  const busy = useRef(false);
  const onScreen = useOnScreen();
  const signOut = useSignOut(reportError);

  async function check() {
    if (busy.current) return;
    busy.current = true;
    setHeld(true);
    setScreen({ busy: true });
    const outcome = await checkVerification({ session: actions, client, reportError });
    busy.current = false;
    if (!onScreen.current) return;
    if (outcome.verified) {
      navigate('/', { replace: true });
      return;
    }
    setScreen({ busy: false, messageId: outcome.messageId });
  }

  async function resend() {
    if (busy.current) return;
    busy.current = true;
    setScreen({ busy: true });
    const messageId = await resendVerification({ session: actions, reportError });
    busy.current = false;
    if (onScreen.current) setScreen({ busy: false, messageId });
  }

  if (session.status === 'signed-in' && session.emailVerified && !held) {
    return <Redirect to="/" replace />;
  }
  return (
    <VerifyEmailView
      email={actions.email() ?? ''}
      busy={screen.busy}
      // The newest wins: signing out clears the message, so that its error shows.
      messageId={screen.messageId ?? (signOut.failed ? 'comun.error_servidor' : undefined)}
      leaving={signOut.leaving}
      onCheck={() => {
        void check();
      }}
      onResend={() => {
        void resend();
      }}
      onSignOut={() => {
        setScreen((current) => ({ busy: current.busy }));
        signOut.signOut({ href: SIGN_IN_PATH, state: SIGNED_OUT_STATE });
      }}
    />
  );
}
