import { useEffect, useRef, useState } from 'react';

import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSessionActions } from '../../shared/session/session-provider';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { RESET_PASSWORD_PATH } from '../sign-in/return-path';
import { LinkStateView, type LinkFailureId } from './link-state-view';
import { checkResetLink, saveNewPassword, type NewPasswordFieldErrorId } from './new-password';
import { NewPasswordView, PasswordSavedView } from './new-password-view';

interface NewPasswordContainerProps {
  /** The one-time code of the link, which lives in memory only. */
  code: string;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/** What c9 shows, from the check of the link to the new password saved. */
type Screen =
  | { readonly name: 'checking' }
  | { readonly name: 'unreachable'; readonly errorId: LinkFailureId }
  | { readonly name: 'unusable' }
  | {
      readonly name: 'form';
      readonly sending: boolean;
      readonly errorId?: LinkFailureId;
      readonly fieldError?: { readonly id: NewPasswordFieldErrorId };
    }
  | { readonly name: 'saved' };

/**
 * c9 for a link to reset the password (G2 § 15): checks its code, asks for the new password and
 * saves it, and leaves everything on screen to the views (ADR-0004). The email of the account of the
 * link only serves to check the new password (D-PASSWORDWORDS): it is kept in a ref, never in the
 * state of the page and never on screen. The password goes from the form to the SDK.
 */
export function NewPasswordContainer({ code, reportError }: NewPasswordContainerProps) {
  const session = useSessionActions();
  const [screen, setScreen] = useState<Screen>({ name: 'checking' });
  const email = useRef('');
  // Checked once, also when `StrictMode` runs the effect twice: the code is not used up by the
  // check, but one request is enough.
  const checked = useRef(false);
  // A second press, or Enter in the field, while it saves sends nothing, as on c1.
  const saving = useRef(false);
  const onScreen = useOnScreen();

  useEffect(() => {
    if (checked.current) return;
    checked.current = true;
    void (async () => {
      const check = await checkResetLink({ session, reportError }, code);
      // The person left c9 while it checked: the screen that closed has no state left to change.
      if (!onScreen.current) return;
      if (check.kind === 'valid') {
        email.current = check.email;
        setScreen({ name: 'form', sending: false });
      } else if (check.kind === 'unusable') {
        setScreen({ name: 'unusable' });
      } else {
        setScreen({ name: 'unreachable', errorId: check.errorId });
      }
    })();
  }, [code, session, reportError, onScreen]);

  async function save(password: string) {
    if (saving.current) return;
    saving.current = true;
    setScreen({ name: 'form', sending: true });

    const outcome = await saveNewPassword(
      { session, reportError },
      { code, email: email.current, password },
    );
    if (!onScreen.current) return;
    saving.current = false;
    switch (outcome.kind) {
      case 'saved':
        setScreen({ name: 'saved' });
        break;
      case 'unusable':
        setScreen({ name: 'unusable' });
        break;
      case 'field-error':
        setScreen({ name: 'form', sending: false, fieldError: { id: outcome.errorId } });
        break;
      case 'error':
        setScreen({ name: 'form', sending: false, errorId: outcome.errorId });
        break;
    }
  }

  // Each state takes the place of the last one, so its title takes the focus as it appears
  // (`ScreenInPlace`, around c9). From checking to its answer, the same view keeps its title and
  // its live regions, which announce the answer.
  switch (screen.name) {
    case 'checking':
      return <LinkStateView state="checking" />;
    case 'unreachable':
      return <LinkStateView state="unreachable" errorId={screen.errorId} />;
    case 'unusable':
      return <LinkStateView state="unusable" againHref={RESET_PASSWORD_PATH} />;
    case 'form':
      return (
        <NewPasswordView
          sending={screen.sending}
          errorId={screen.errorId}
          fieldError={screen.fieldError}
          onSubmit={(password) => {
            void save(password);
          }}
        />
      );
    case 'saved':
      return <PasswordSavedView />;
  }
}
