import { useLocation, useSearch } from 'wouter';

import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSignOut } from '../session/use-sign-out';
import { signInHref } from '../sign-in/return-path';
import { SessionExpiredView } from './session-expired-view';

interface SessionExpiredContainerProps {
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/**
 * «Iniciar sesión otra vez» (G2 § 15, «El recorrido»): it signs out on this device, and then opens c1
 * with the way back to the address under c15, its path and its query, so that the person comes back
 * where they were (ADR-0012). It signs out first, because c1 sends whoever is signed in home. The
 * way back is a path of this app, as c1 only takes one (`returnPathFrom`).
 */
export function SessionExpiredContainer({ reportError }: SessionExpiredContainerProps) {
  const [path] = useLocation();
  const search = useSearch();
  const { leaving, failed, signOut } = useSignOut(reportError, { comingBack: true });

  return (
    <SessionExpiredView
      leaving={leaving}
      failed={failed}
      onSignInAgain={() => {
        signOut({ href: signInHref(search === '' ? path : `${path}?${search}`) });
      }}
    />
  );
}
