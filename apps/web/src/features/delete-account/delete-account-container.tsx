import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import type { SaveFailureId } from '../onboarding/onboarding';
import { loadAccount } from '../settings/settings';
import { SETTINGS_PATH } from '../sign-in/return-path';
import {
  CONFIRM_DELETION_PATH,
  confirmationState,
  openedFromSettings,
} from './delete-account-route';
import { DeleteAccountView } from './delete-account-view';

interface DeleteAccountContainerProps {
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/** The alias of now, once `GET /me` has answered; otherwise why it could not be read, or nothing yet. */
type Load =
  | { readonly status: 'loading' }
  | { readonly status: 'failed'; readonly errorId: SaveFailureId }
  | { readonly status: 'loaded'; readonly alias: string };

/**
 * c13 at `/settings/delete-account`, behind `RequireSession`, which only lets in an account whose
 * email is verified, and leaves everything on screen to the view (ADR-0004). It reads `GET /me` once,
 * as Ajustes and c11 do, for the alias that the effects name, and sends nothing else.
 *
 * «Continuar» opens c14 as a new entry of the history, marked with whether c13 was opened from
 * Ajustes. «Volver» goes back to Ajustes: when the entry of c13 says that Ajustes opened it, with
 * the browser's own «Atrás», so that the history returns to the entry of Ajustes that it already
 * has; opened any other way, it replaces c13 with Ajustes in the history (ADR-0012).
 */
export function DeleteAccountContainer({ client, reportError }: DeleteAccountContainerProps) {
  const [, navigate] = useLocation();
  const fromSettings = openedFromSettings(useHistoryState<unknown>());
  const [load, setLoad] = useState<Load>({ status: 'loading' });

  useEffect(() => {
    let current = true;
    void loadAccount({ client, reportError }).then((outcome) => {
      if (!current) return;
      setLoad(
        outcome.ok
          ? { status: 'loaded', alias: outcome.account.alias }
          : { status: 'failed', errorId: outcome.errorId },
      );
    });
    return () => {
      current = false;
    };
  }, [client, reportError]);

  return (
    <DeleteAccountView
      alias={load.status === 'loaded' ? load.alias : undefined}
      failureId={load.status === 'failed' ? load.errorId : undefined}
      onBack={() => {
        if (fromSettings) window.history.back();
        else navigate(SETTINGS_PATH, { replace: true });
      }}
      onContinue={() => {
        navigate(CONFIRM_DELETION_PATH, { state: confirmationState(fromSettings) });
      }}
    />
  );
}
