import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { ApiStatusView, type ApiStatus } from './api-status-view';
import { fetchApiStatus } from './fetch-api-status';

const DEFAULT_TIMEOUT_MS = 15_000;

interface ApiStatusContainerProps {
  client: ApiClient;
  timeoutMs?: number;
  /** Where an answer outside the contract goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/** Gets the data, and leaves everything on screen to the view (ADR-0004). */
export function ApiStatusContainer({
  client,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  reportError,
}: ApiStatusContainerProps) {
  const [apiStatus, setApiStatus] = useState<ApiStatus>({ state: 'loading' });

  useEffect(() => {
    const controller = new AbortController();

    fetchApiStatus(client, { signal: controller.signal, timeoutMs }).then(
      ({ status }) => {
        setApiStatus({ state: 'available', status });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        // No network, an error status or no answer in time is the state of the API, and the view
        // says so. An answer outside the contract is a bug as well, so it also goes to Sentry,
        // as a code with no text (ADR-0006).
        if (error instanceof CodedError && error.code === CODES.API_CONTRACT_MISMATCH)
          reportError?.(error);
        setApiStatus({ state: 'unavailable' });
      },
    );

    return () => {
      controller.abort();
    };
  }, [client, timeoutMs, reportError]);

  return <ApiStatusView apiStatus={apiStatus} />;
}
