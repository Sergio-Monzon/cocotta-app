import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSession, useSessionActions } from '../../shared/session/session-provider';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { continuePath } from '../email-action/verify-link';
import { useSignOut } from '../session/use-sign-out';
import { ONBOARDING_PATH, SIGN_IN_PATH, SIGNED_OUT_STATE } from '../sign-in/return-path';
import { checkVerification, resendVerification, type VerifyEmailMessageId } from './verify-email';
import { VerifyEmailView } from './verify-email-view';

interface VerifyEmailContainerProps {
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/** What runs after a press: «Ya lo verifiqué» checks, and «Reenviar el correo» sends. */
type Call = 'check' | 'resend';

interface Screen {
  /** The call that runs, while «Ya lo verifiqué» and «Reenviar el correo» are inactive. */
  running?: Call | undefined;
  messageId?: VerifyEmailMessageId | undefined;
}

/**
 * c7 at `/verify-email`, the only address where `UnverifiedEmailGate` lets an account without its
 * email verified stay, and leaves everything on screen to the view (ADR-0004). An account whose
 * email is verified has nothing to do here: c7 asks the API for the account, with both buttons
 * inactive, and leads in its place to 17a while the question of onboarding has no answer
 * (D-ONBOARDING), and home otherwise or when the API cannot say, as «Continuar» of c9 does.
 *
 * c7 does one call at a time, and says what it is doing while it runs. While «Ya lo verifiqué»
 * checks, the screen holds its route: the SDK may say that the email is verified before the API has
 * answered, and only both together send the person on (D-PASSWORD). It keeps holding afterwards
 * only while the SDK says verified and the API has not confirmed it; otherwise a verification that
 * arrives another way, as from another tab, leads the person on as on arrival. Once both confirm
 * it, the person goes home, or to 17a while the question of onboarding has no answer (D-ONBOARDING),
 * which the same `GET /me` says.
 */
export function VerifyEmailContainer({ client, reportError }: VerifyEmailContainerProps) {
  const session = useSession();
  const actions = useSessionActions();
  const [, navigate] = useLocation();
  const [screen, setScreen] = useState<Screen>({});
  // The SDK read the email as verified and the API did not confirm it: the word of the SDK alone
  // sends nobody on, until a check that both confirm.
  const [unconfirmed, setUnconfirmed] = useState(false);
  // One call at a time: a second press of either button while one runs does nothing. A ref, and not
  // the state, so that two presses before React renders the inactive buttons still make one call.
  const running = useRef(false);
  // How many times «Cerrar sesión» was pressed. A call that started before the last press ends
  // without a word and sends nobody anywhere, so that what signing out says stays on screen.
  const signOuts = useRef(0);
  // The email turned verified without a check of this screen: c7 asks the API once where the person
  // goes. A ref for the press that arrives before React renders the inactive buttons, and the state
  // for those buttons.
  const leaving = useRef(false);
  const [asking, setAsking] = useState(false);
  const onScreen = useOnScreen();
  const signOut = useSignOut(reportError);

  async function check() {
    if (running.current || leaving.current) return;
    running.current = true;
    const pressed = signOuts.current;
    setScreen({ running: 'check', messageId: 'verificar.comprobando' });

    const outcome = await checkVerification({ session: actions, client, reportError });
    running.current = false;
    if (!onScreen.current) return;
    const late = signOuts.current !== pressed;
    if (outcome.verified && !late) {
      // The screen is leaving: it stays held, and says nothing more.
      navigate(outcome.onboarded ? '/' : ONBOARDING_PATH, { replace: true });
      return;
    }
    // What the SDK read, when it answered; when it did not, the hold stays as it was.
    const sessionVerified = outcome.verified || outcome.sessionVerified;
    setUnconfirmed((held) => sessionVerified ?? held);
    setScreen({ messageId: late || outcome.verified ? undefined : outcome.messageId });
  }

  async function resend() {
    if (running.current || leaving.current) return;
    running.current = true;
    const pressed = signOuts.current;
    setScreen({ running: 'resend', messageId: 'verificar.enviando' });

    const messageId = await resendVerification({ session: actions, reportError });
    running.current = false;
    if (!onScreen.current) return;
    setScreen({ messageId: signOuts.current === pressed ? messageId : undefined });
  }

  const held = screen.running === 'check' || unconfirmed;
  const verified = session.status === 'signed-in' && session.emailVerified && !held;
  useEffect(() => {
    if (!verified || leaving.current) return;
    leaving.current = true;
    setAsking(true);
    const pressed = signOuts.current;
    void (async () => {
      const path = await continuePath({ client, reportError });
      if (!onScreen.current) return;
      // As after «Ya lo verifiqué»: signing out meanwhile keeps what it says on screen.
      if (signOuts.current === pressed) {
        navigate(path, { replace: true });
        return;
      }
      leaving.current = false;
      setAsking(false);
    })();
  }, [verified, client, reportError, navigate, onScreen]);

  return (
    <VerifyEmailView
      email={actions.email()}
      busy={screen.running !== undefined || asking}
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
        signOuts.current += 1;
        setScreen(({ running: call }) => ({ running: call }));
        signOut.signOut({ href: SIGN_IN_PATH, state: SIGNED_OUT_STATE });
      }}
    />
  );
}
