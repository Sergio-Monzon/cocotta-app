import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSignOut } from '../session/use-sign-out';
import { SIGN_IN_PATH, SIGNED_OUT_STATE } from '../sign-in/return-path';
import { SettingsView } from './settings-view';

interface SettingsContainerProps {
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/**
 * Ajustes at `/settings`, behind `RequireSession`, which only lets in an account whose email is
 * verified, and leaves everything on screen to the view (ADR-0004). «Cerrar sesión» signs out on
 * this device, and c1 then says so (D-AUTHEXTRA).
 */
export function SettingsContainer({ reportError }: SettingsContainerProps) {
  const { leaving, failed, signOut } = useSignOut(reportError);

  return (
    <SettingsView
      leaving={leaving}
      failed={failed}
      onSignOut={() => {
        signOut({ href: SIGN_IN_PATH, state: SIGNED_OUT_STATE });
      }}
    />
  );
}
