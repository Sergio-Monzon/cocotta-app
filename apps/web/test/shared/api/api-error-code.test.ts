import { API_ERROR_CODES } from '@cocotta/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiErrorCode } from '../../../src/shared/api/api-error-code';
import { createApiClient } from '../../../src/shared/api/client';
import { CODES } from '../../../src/shared/errors/codes';

/** What openapi-fetch gives in `error` for an answer of the API with this status and body. */
async function errorBodyOf(response: Response): Promise<unknown> {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(response)),
  );
  const { error } = await createApiClient('http://api.test').GET('/me');
  return error;
}

// D-ERRORBODY: the body of an error is `{ statusCode, code }`, with a code of a closed list, and the
// screens choose their text from the catalog by that code. Anything else is an error status with
// nothing more to say.
describe('apiErrorCode', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(API_ERROR_CODES.map((code) => [code]))('reads the code %s of the contract', (code) => {
    expect(apiErrorCode({ statusCode: 401, code })).toBe(code);
  });

  it('reads the code of an answer as openapi-fetch gives its body', async () => {
    const body = await errorBodyOf(
      Response.json({ statusCode: 403, code: 'EMAIL_NOT_VERIFIED' }, { status: 403 }),
    );

    expect(apiErrorCode(body)).toBe('EMAIL_NOT_VERIFIED');
  });

  // A newer API may answer with a code that this build of the web does not know yet.
  it('gives an error status for a code outside the contract', () => {
    expect(apiErrorCode({ statusCode: 400, code: 'SOMETHING_NEW' })).toBe(CODES.API_ERROR_STATUS);
  });

  // A route that does not exist, or a 500 without a code, keeps the body of NestJS (ADR-0011).
  it('gives an error status for the body of NestJS, which has no code', () => {
    expect(
      apiErrorCode({ statusCode: 404, message: 'Cannot GET /nowhere', error: 'Not Found' }),
    ).toBe(CODES.API_ERROR_STATUS);
  });

  // A proxy or the hosting may answer before the API, with a page of their own.
  it('gives an error status for a body that is not JSON', async () => {
    const body = await errorBodyOf(new Response('<h1>502 Bad Gateway</h1>', { status: 502 }));

    expect(body).toBe('<h1>502 Bad Gateway</h1>');
    expect(apiErrorCode(body)).toBe(CODES.API_ERROR_STATUS);
  });

  it('gives an error status for an empty body, with or without its length', async () => {
    const empty = await errorBodyOf(new Response(null, { status: 500 }));
    const none = await errorBodyOf(
      new Response(null, { status: 500, headers: { 'Content-Length': '0' } }),
    );

    expect([empty, none]).toEqual(['', undefined]);
    expect(apiErrorCode(empty)).toBe(CODES.API_ERROR_STATUS);
    expect(apiErrorCode(none)).toBe(CODES.API_ERROR_STATUS);
  });

  it.each([[null], [42], [['IDENTITY_TOKEN_EXPIRED']], [{ code: 'IDENTITY_TOKEN_EXPIRED' }]])(
    'gives an error status for %j, which is not the body of the contract',
    (body) => {
      expect(apiErrorCode(body)).toBe(CODES.API_ERROR_STATUS);
    },
  );
});
