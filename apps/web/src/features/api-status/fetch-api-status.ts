import { healthResponseSchema } from '@cocotta/contracts';

import type { ApiClient, HealthResponse } from '../../shared/api/client';
import { CodedError } from '../../shared/errors/coded-error';

/**
 * The code of an answer that the API sent as a success, but outside its contract. The errors below
 * write it again as a literal, because ESLint only accepts a literal in `new CodedError()`, and the
 * tests of the container fail if the two differ (ADR-0006).
 */
export const OUTSIDE_THE_CONTRACT = 'API_CONTRACT_MISMATCH';

/**
 * Asks the API for its status. Rejects on anything but a live answer that matches the contract: no
 * network, an error status, a body that is not JSON, a body outside the contract, or no answer
 * before the timeout. The API may be starting from zero on Cloud Run, so the timeout is generous.
 *
 * A success outside the contract, also one that is not even JSON, as from a wrong address, rejects
 * with a `CodedError` of code `OUTSIDE_THE_CONTRACT`, and what broke it as its cause: that one is a
 * bug. Every other failure is the state of the network or of the API.
 */
export async function fetchApiStatus(
  client: ApiClient,
  { signal, timeoutMs }: { signal: AbortSignal; timeoutMs: number },
): Promise<HealthResponse> {
  const { data, response } = await client
    .GET('/health', {
      signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
      // The browser's HTTP cache must not answer in place of the API. The service worker does not
      // either, because it does not cache the API at all (ADR-0002).
      cache: 'no-store',
    })
    .catch((error: unknown) => {
      // The client reads a success as JSON: a `SyntaxError` means that its body was something else.
      throw error instanceof SyntaxError
        ? new CodedError('API_CONTRACT_MISMATCH', { cause: error })
        : error;
    });
  if (!response.ok) throw new CodedError('API_ERROR_STATUS');

  const health = healthResponseSchema.safeParse(data);
  if (!health.success) throw new CodedError('API_CONTRACT_MISMATCH', { cause: health.error });
  return health.data;
}
