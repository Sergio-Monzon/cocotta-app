import { useRef, useState } from 'react';
import { useLocation } from 'wouter';

import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSessionActions } from '../../shared/session/session-provider';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { forgetCopy } from '../cooking/cook-copy';
import { forgetAllUnsaved } from '../recipes/unsaved-recipes';

/** Where the person goes once signed out: an address of c1, and the state of the history for it. */
export interface SignOutDestination {
  readonly href: string;
  readonly state?: unknown;
}

export interface SignOut {
  /** While it signs out: the button that asked for it is inactive, and a second press does nothing. */
  readonly leaving: boolean;
  /** It could not sign out: the screen shows `comun.error_servidor`, and the person may try again. */
  readonly failed: boolean;
  /** Signs out on this device, and then goes to `to`, in place of the screen in the history. */
  readonly signOut: (to: SignOutDestination) => void;
}

/**
 * Signs out on this device (D-AUTHEXTRA), with `useSessionActions`, never with the SDK, and then takes
 * the person to c1. It signs out first: c1 sends whoever is still signed in home (`GuestRoute`).
 *
 * Signing out only clears what the SDK keeps on this device, so a failure is a bug: `reportError`
 * gets `IDENTITY_SIGN_OUT_FAILED`, and nothing else. The screen that asked may have closed by the
 * time it ends, as the guard of its route sends the person to c1 once the page is signed out: it
 * still goes on to `to`, which only a screen that is still there could not reach otherwise.
 *
 * The recipes that the person did not save go from this browser with their session (D-FORMRECOVERY),
 * unless `comingBack`: when the session expired, what they were writing is what they come back for. The
 * copy of a recipe that they were cooking always goes (ADR-0020 § 4).
 */
export function useSignOut(
  reportError?: ReportHandledError,
  { comingBack = false }: { comingBack?: boolean } = {},
): SignOut {
  const session = useSessionActions();
  const [, navigate] = useLocation();
  const [state, setState] = useState({ leaving: false, failed: false });
  const leaving = useRef(false);
  const onScreen = useOnScreen();

  async function signOut(to: SignOutDestination) {
    if (leaving.current) return;
    leaving.current = true;
    setState({ leaving: true, failed: false });
    const account = session.accountId();
    try {
      await session.signOut();
    } catch {
      reportError?.(new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED));
      leaving.current = false;
      if (onScreen.current) setState({ leaving: false, failed: true });
      return;
    }
    forgetCopy();
    if (!comingBack) forgetAllUnsaved(account);
    navigate(to.href, { replace: true, state: to.state });
  }

  return {
    ...state,
    signOut: (to) => {
      void signOut(to);
    },
  };
}
