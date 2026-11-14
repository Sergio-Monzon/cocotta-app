import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchApiStatus } from '../../../src/features/api-status/fetch-api-status';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';

// Pins a behavior of `openapi-fetch` 0.17.0 that the container relies on: it reads the body of an
// error status as JSON inside a `try`, so broken JSON there never throws a `SyntaxError`, and the
// answer stays the state of the API, not a broken contract that would be reported. If a new version
// of the library threw instead, this test would fail before Sentry received the noise.
describe('fetchApiStatus', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects with API_ERROR_STATUS, not a broken contract, when an error status carries broken JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response('{"message":', {
            status: 500,
            headers: { 'content-type': 'application/json' },
          }),
        ),
      ),
    );

    const answer = fetchApiStatus(createApiClient('http://api.test'), {
      signal: new AbortController().signal,
      timeoutMs: 1_000,
    });

    await expect(answer).rejects.toThrow(CodedError);
    await expect(answer).rejects.toMatchObject({ code: 'API_ERROR_STATUS' });
  });
});
