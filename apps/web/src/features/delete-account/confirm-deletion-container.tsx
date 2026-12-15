import { Redirect, useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { SETTINGS_PATH } from '../sign-in/return-path';
import { ConfirmDeletionView } from './confirm-deletion-view';
import { confirmationOrigin, DELETE_ACCOUNT_PATH } from './delete-account-route';
import { useDeleteAccount } from './use-delete-account';

interface ConfirmDeletionContainerProps {
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/**
 * c14 at `/settings/delete-account/confirm`, behind `RequireSession`, which only lets in an account
 * whose email is verified, and leaves everything on screen to the view (ADR-0004). «Borrar la
 * cuenta» deletes with `useDeleteAccount`, which checks the password again, sends `DELETE /me` with
 * the new token, signs out and opens c1 with «Info: hemos borrado tu cuenta.» (ADR-0011).
 *
 * It only opens from «Continuar» of c13, whose mark its entry of the history carries, so that nobody
 * reaches the password without the effects (AUTH-3): opened any other way, as a written address, it
 * goes to c13, in its place in the history. «Cancelar» goes back to Ajustes with nothing sent: two
 * entries back when c13 was opened from Ajustes, so that the history returns to the entry of Ajustes
 * that it already has; otherwise it replaces c14 with Ajustes (ADR-0012).
 */
export function ConfirmDeletionContainer({ client, reportError }: ConfirmDeletionContainerProps) {
  const [, navigate] = useLocation();
  const origin = confirmationOrigin(useHistoryState<unknown>());
  const { deleting, failure, deleteAccount } = useDeleteAccount(client, reportError);

  if (origin === undefined) return <Redirect to={DELETE_ACCOUNT_PATH} replace />;

  return (
    <ConfirmDeletionView
      deleting={deleting}
      failure={failure}
      onSubmit={deleteAccount}
      onCancel={() => {
        if (origin === 'settings') window.history.go(-2);
        else navigate(SETTINGS_PATH, { replace: true });
      }}
    />
  );
}
