import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSession, useSessionActions } from '../../shared/session/session-provider';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { SIGN_IN_PATH, VERIFY_EMAIL_PATH } from '../sign-in/return-path';
import { LinkStateView, type LinkFailureId } from './link-state-view';
import { applyVerifyLink, continuePath, refreshVerifiedSession } from './verify-link';

interface VerifyLinkContainerProps {
  /** The one-time code of the link, which lives in memory only. */
  code: string;
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/**
 * What c9 shows for a link to verify the email. `applied`: the code is used, and the page waits to
 * know who is signed in here, and gives them the new token; it still says that it checks the link.
 */
type Screen =
  | { readonly name: 'checking' }
  | { readonly name: 'applied' }
  | { readonly name: 'verified' }
  | { readonly name: 'unusable' }
  | { readonly name: 'unreachable'; readonly errorId: LinkFailureId };

/**
 * c9 for a link to verify the email (G2 § 15): applies its code, gives the person signed in here the
 * new token, and says that the email is verified, with «Continuar»; and leaves everything on screen
 * to the view (ADR-0004). It holds its route meanwhile, as c7 does: no gate moves the person away
 * from `/auth/action` while the session turns verified (ADR-0012).
 *
 * «Continuar» decides where it leads when it is pressed (`verificar.continuar`): to c1 without a
 * session in this browser; with one, it asks the API for the account, inactive meanwhile, and leads
 * to 17a while the question of onboarding has no answer (D-ONBOARDING), and home otherwise.
 */
export function VerifyLinkContainer({ code, client, reportError }: VerifyLinkContainerProps) {
  const session = useSession();
  const actions = useSessionActions();
  const [, navigate] = useLocation();
  const [screen, setScreen] = useState<Screen>({ name: 'checking' });
  // Each step once, also when `StrictMode` runs the effects twice: the first use spends the code.
  const applying = useRef(false);
  const refreshing = useRef(false);
  // One question to the API at a time: a second press of «Continuar» while it asks does nothing.
  const continuing = useRef(false);
  const [asking, setAsking] = useState(false);
  const onScreen = useOnScreen();

  async function continueOn() {
    // In place of c9, whose address no longer holds the link: «Atrás» would show its error.
    if (session.status !== 'signed-in') {
      navigate(SIGN_IN_PATH, { replace: true });
      return;
    }
    if (continuing.current) return;
    continuing.current = true;
    setAsking(true);
    const path = await continuePath({ client, reportError });
    // The person left c9 while it asked: the screen that closed sends them nowhere.
    if (!onScreen.current) return;
    navigate(path, { replace: true });
  }

  useEffect(() => {
    if (applying.current) return;
    applying.current = true;
    void (async () => {
      const outcome = await applyVerifyLink({ session: actions, reportError }, code);
      // The person left c9 while it applied the code: the screen that closed has no state left.
      if (!onScreen.current) return;
      if (outcome.kind === 'verified') {
        setScreen({ name: 'applied' });
      } else if (outcome.kind === 'unusable') {
        setScreen({ name: 'unusable' });
      } else {
        setScreen({ name: 'unreachable', errorId: outcome.errorId });
      }
    })();
  }, [code, actions, reportError, onScreen]);

  // The SDK reads the session from IndexedDB, and the person from Identity Platform, while the code
  // is applied, so the page may not know yet who is signed in. Once it does, the person signed in
  // gets the new token before c9 says that the email is verified; with no one, there is no token.
  const status = session.status;
  useEffect(() => {
    if (screen.name !== 'applied' || status === 'unknown' || refreshing.current) return;
    refreshing.current = true;
    void (async () => {
      if (status === 'signed-in') await refreshVerifiedSession({ session: actions, reportError });
      if (!onScreen.current) return;
      setScreen({ name: 'verified' });
    })();
  }, [screen.name, status, actions, reportError, onScreen]);

  // Each state takes the place of the last one under the same title, as one view, so that its live
  // regions announce the answer; the error state, under its own (`ScreenInPlace`, around c9).
  switch (screen.name) {
    case 'checking':
    case 'applied':
      return <LinkStateView state="checking" verifying />;
    case 'unreachable':
      return <LinkStateView state="unreachable" errorId={screen.errorId} verifying />;
    case 'unusable':
      return <LinkStateView state="unusable" againHref={VERIFY_EMAIL_PATH} />;
    case 'verified':
      return (
        <LinkStateView
          state="verified"
          continuing={asking}
          onContinue={() => {
            void continueOn();
          }}
        />
      );
  }
}
