import { useRef, useState } from 'react';
import { useLocation } from 'wouter';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { saveOnboardingAnswer, type OnboardingAnswer } from './onboarding';
import { OnboardingView, type OnboardingMessageId } from './onboarding-view';

interface OnboardingContainerProps {
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

interface Screen {
  answer?: OnboardingAnswer;
  saving: boolean;
  messageId?: OnboardingMessageId;
}

/**
 * 17a at `/onboarding` (D-ONBOARDINGROUTE), behind `RequireSession`, which only lets in an account
 * whose email is verified, and leaves everything on screen to the view (ADR-0004). The answer lives
 * in the page until «Continuar» saves it with `PATCH /me`; then the person goes home, in place of
 * 17a in the history, until M5 brings 17c (D-ONBOARDINGNEXT). Leaving without an answer saves
 * nothing, and the account is asked again on its next sign-in (D-ONBOARDING).
 */
export function OnboardingContainer({ client, reportError }: OnboardingContainerProps) {
  const [, navigate] = useLocation();
  const [screen, setScreen] = useState<Screen>({ saving: false });
  // One save at a time. A ref, and not the state, so that two presses before React renders the
  // inactive button still save once.
  const saving = useRef(false);
  const onScreen = useOnScreen();

  async function save(answer: OnboardingAnswer) {
    if (saving.current) return;
    saving.current = true;
    setScreen({ answer, saving: true });

    const outcome = await saveOnboardingAnswer({ client, reportError }, answer);
    // The person left 17a while it saved: the screen that closed sends them nowhere.
    if (!onScreen.current) return;
    if (outcome.saved) {
      // The screen is leaving: it stays inactive, and says nothing more.
      navigate('/', { replace: true });
      return;
    }
    saving.current = false;
    setScreen({ answer, saving: false, messageId: outcome.errorId });
  }

  return (
    <OnboardingView
      answer={screen.answer}
      saving={screen.saving}
      messageId={screen.messageId}
      onChoose={(answer) => {
        setScreen({ answer, saving: false });
      }}
      onContinue={() => {
        if (screen.answer === undefined) {
          setScreen({ saving: false, messageId: 'onboarding.error' });
          return;
        }
        void save(screen.answer);
      }}
    />
  );
}
