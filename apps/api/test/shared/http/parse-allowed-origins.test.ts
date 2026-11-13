import { describe, expect, it } from 'vitest';

import { parseAllowedOrigins } from '../../../src/shared/http/cors.js';

describe('parseAllowedOrigins', () => {
  it.each([[undefined], [''], ['   '], [' , ,']])('denies everything for %j', (value) => {
    expect(parseAllowedOrigins(value)).toEqual([]);
  });

  it('reads a comma-separated list, ignoring the spaces around each origin', () => {
    expect(parseAllowedOrigins('http://localhost:8080, https://cocotta.test')).toEqual([
      'http://localhost:8080',
      'https://cocotta.test',
    ]);
  });

  // Each of these would either open the API or never match what a browser sends, so the server
  // must refuse to start instead of ignoring it.
  it.each([
    ['a wildcard', '*'],
    ['a wildcard among valid origins', 'https://cocotta.test,*'],
    ['a wildcard in the host', 'https://*.cocotta.test'],
    ['the origin of a sandboxed page', 'null'],
    ['a host with no scheme', 'cocotta.test'],
    ['a scheme other than HTTP', 'ftp://cocotta.test'],
    ['a trailing slash', 'https://cocotta.test/'],
    ['a path', 'https://cocotta.test/app'],
    ['capital letters, which a browser never sends', 'https://Cocotta.test'],
  ])('rejects %s', (_name, value) => {
    expect(() => parseAllowedOrigins(value)).toThrow(/CORS_ALLOWED_ORIGINS/);
  });
});
