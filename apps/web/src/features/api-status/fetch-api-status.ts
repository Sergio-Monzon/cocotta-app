import { healthResponseSchema } from '@cocotta/contracts';

import type { ApiClient, HealthResponse } from '../../shared/api/client';

/**
 * Asks the API for its status. Rejects on anything but a live answer that matches the contract: no
 * network, an error status, a body that is not JSON, a body outside the contract, or no answer
 * before the timeout. The API may be starting from zero on Cloud Run, so the timeout is generous.
 */
export async function fetchApiStatus(
  client: ApiClient,
  { signal, timeoutMs }: { signal: AbortSignal; timeoutMs: number },
): Promise<HealthResponse> {
  const { data } = await client.GET('/health', {
    signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
    // The browser's HTTP cache must not answer in place of the API. The service worker does not
    // either, because it does not cache the API at all (ADR-0002).
    cache: 'no-store',
  });
  return healthResponseSchema.parse(data);
}
