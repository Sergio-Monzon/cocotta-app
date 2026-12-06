import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';

import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSessionActions } from '../../shared/session/session-provider';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { RESET_PASSWORD_PATH, typedEmailFrom } from '../sign-in/return-path';
import {
  requestResetLink,
  type ResetLinkErrorId,
  type ResetLinkFieldErrorId,
} from './reset-password';
import { ResetPasswordView } from './reset-password-view';

interface ResetPasswordContainerProps {
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

interface Screen {
  sending: boolean;
  sent: boolean;
  errorId?: ResetLinkErrorId;
  fieldError?: { readonly id: ResetLinkFieldErrorId };
}

/**
 * Asks for the link to reset the password, and leaves everything on screen to the view (ADR-0004).
 * The screen stays as it is after each answer, with what was written, so the person can correct the
 * address or ask again.
 */
export function ResetPasswordContainer({ reportError }: ResetPasswordContainerProps) {
  const session = useSessionActions();
  const [, navigate] = useLocation();
  // WCAG 3.3.7: the email written on c1, from the state of the history, as the text that the field
  // starts with. Read once: the field keeps it, and it must not change under the person's hands.
  const arrived = useHistoryState<unknown>();
  const [typed] = useState(() => typedEmailFrom(arrived));
  // Then the entry of c8 in the history lets it go, so that going back and forth on this device
  // brings it back no more. Its address never had it.
  useEffect(() => {
    if (typed !== undefined) navigate(RESET_PASSWORD_PATH, { replace: true });
  }, [typed, navigate]);
  const [screen, setScreen] = useState<Screen>({ sending: false, sent: false });
  // A second press, or Enter in the field, while it asks sends nothing, as on c1. A ref, and not the
  // state, so that two presses before the page renders again still send once.
  const sending = useRef(false);
  const onScreen = useOnScreen();

  async function send(email: string) {
    if (sending.current) return;
    sending.current = true;
    setScreen({ sending: true, sent: false });

    const outcome = await requestResetLink({ session, reportError }, email);
    // The person left c8 while it asked: the screen that closed has no state left to change.
    if (!onScreen.current) return;
    sending.current = false;
    switch (outcome.kind) {
      case 'sent':
        setScreen({ sending: false, sent: true });
        break;
      case 'field-error':
        setScreen({ sending: false, sent: false, fieldError: { id: outcome.errorId } });
        break;
      case 'error':
        setScreen({ sending: false, sent: false, errorId: outcome.errorId });
        break;
    }
  }

  return (
    <ResetPasswordView
      sending={screen.sending}
      sent={screen.sent}
      errorId={screen.errorId}
      fieldError={screen.fieldError}
      email={typed}
      onSubmit={(email) => {
        void send(email);
      }}
    />
  );
}
