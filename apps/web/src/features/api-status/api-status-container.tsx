import { useEffect, useState } from 'react';

import type { ApiClient } from '../../shared/api/client';
import { ApiStatusView, type ApiStatus } from './api-status-view';
import { fetchApiStatus } from './fetch-api-status';

const DEFAULT_TIMEOUT_MS = 15_000;

interface ApiStatusContainerProps {
  client: ApiClient;
  timeoutMs?: number;
}

/** Gets the data, and leaves everything on screen to the view (ADR-0004). */
export function ApiStatusContainer({
  client,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: ApiStatusContainerProps) {
  const [apiStatus, setApiStatus] = useState<ApiStatus>({ state: 'loading' });

  useEffect(() => {
    const controller = new AbortController();

    fetchApiStatus(client, { signal: controller.signal, timeoutMs }).then(
      ({ status }) => {
        setApiStatus({ state: 'available', status });
      },
      () => {
        if (!controller.signal.aborted) setApiStatus({ state: 'unavailable' });
      },
    );

    return () => {
      controller.abort();
    };
  }, [client, timeoutMs]);

  return <ApiStatusView apiStatus={apiStatus} />;
}
