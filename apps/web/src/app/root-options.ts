import type { RootOptions } from 'react-dom/client';

import type { ReportError } from '../shared/observability/report-errors';

/**
 * The options of the React root that `main.tsx` creates (ADR-0006). Every error that React catches
 * goes to the reporter: the ones that nothing caught, the ones that an error boundary caught, and
 * the ones that React recovered from. Without a reporter, in a build without Sentry, they set
 * nothing, and React keeps its own handling, which logs them.
 */
export function rootOptions(reportError: ReportError | undefined): RootOptions {
  if (reportError === undefined) return {};
  return {
    onUncaughtError: reportError,
    onCaughtError: reportError,
    onRecoverableError: reportError,
  };
}
