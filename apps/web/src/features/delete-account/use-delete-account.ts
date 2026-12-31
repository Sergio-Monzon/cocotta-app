import { useRef, useState } from 'react';
import { useLocation } from 'wouter';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSessionActions } from '../../shared/session/session-provider';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { forgetCopy } from '../cooking/cook-copy';
import { forgetAllUnsaved } from '../recipes/unsaved-recipes';
import { ACCOUNT_DELETED_STATE, SIGN_IN_PATH } from '../sign-in/return-path';
import { deleteAccount, type DeleteAccountFailure } from './delete-account';

export interface DeleteAccount {
  /** While it deletes: «Borrar la cuenta» is inactive, and a second press does nothing. */
  readonly deleting: boolean;
  /** Why the last try did not delete the account, for the screen to say; nothing before one. */
  readonly failure?: DeleteAccountFailure | undefined;
  /**
   * Checks `password` again and deletes the account, and then opens c1, in place of the screen in
   * the history, with «Info: hemos borrado tu cuenta.». The password is never kept.
   */
  readonly deleteAccount: (password: string) => void;
}

/**
 * Deletes the account from c14 (G2 § 15; ADR-0011, «Borrar la cuenta»), one deletion at a time, with
 * `deleteAccount`. Once the account is deleted the page is already signed out, so the guard of the
 * route of the screen may have sent the person to c1: it still goes on to c1 with
 * `ACCOUNT_DELETED_STATE`, as `useSignOut` does with its destination. A failure only changes the
 * state of a screen that is still there (`useOnScreen`).
 */
export function useDeleteAccount(
  client: ApiClient,
  reportError?: ReportHandledError,
): DeleteAccount {
  const session = useSessionActions();
  const [, navigate] = useLocation();
  const [state, setState] = useState<{ deleting: boolean; failure?: DeleteAccountFailure }>({
    deleting: false,
  });
  // A ref, and not the state, so that two presses before the page renders again delete once.
  const deleting = useRef(false);
  const onScreen = useOnScreen();

  async function run(password: string) {
    if (deleting.current) return;
    deleting.current = true;
    setState({ deleting: true });
    const account = session.accountId();
    const outcome = await deleteAccount({ session, client, reportError }, password);
    if (outcome.kind === 'deleted') {
      forgetAllUnsaved(account);
      forgetCopy();
      // The screen is leaving: it stays held, and deletes nothing more.
      navigate(SIGN_IN_PATH, { replace: true, state: ACCOUNT_DELETED_STATE });
      return;
    }
    deleting.current = false;
    if (onScreen.current) setState({ deleting: false, failure: outcome });
  }

  return {
    ...state,
    deleteAccount: (password) => {
      void run(password);
    },
  };
}
