import { describe, expect, it } from 'vitest';

import { parseDatabaseUrl } from '../../../src/shared/database/database-url.js';
import { CodedError, codeOf } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';

// Only a test value, but written as a password would be, to see that nothing repeats it.
const HIDDEN = 'quiet-quail-under-the-table';

/** What `parseDatabaseUrl` threw, so that a test can look at all of it. */
function failureOf(value: string | undefined): unknown {
  try {
    parseDatabaseUrl(value);
  } catch (error) {
    return error;
  }
  throw new Error('parseDatabaseUrl accepted the value.');
}

describe('parseDatabaseUrl', () => {
  it.each([
    ['the local database of Compose', 'postgres://cocotta:local@postgres:5432/cocotta'],
    ['the long scheme', 'postgresql://cocotta:local@127.0.0.1:5432/cocotta'],
    ['no port, which means 5432', 'postgres://cocotta:local@db.example.test/cocotta'],
    [
      'the options that Neon adds when the string is copied',
      'postgresql://owner:local@ep-quiet.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
    ],
  ])('accepts %s, unchanged', (_name, value) => {
    expect(parseDatabaseUrl(value)).toBe(value);
  });

  it.each([
    ['not set', undefined],
    ['empty', ''],
  ])('refuses to start when DATABASE_URL is %s', (_name, value) => {
    expect(codeOf(failureOf(value))).toBe(CODES.DATABASE_URL_MISSING);
  });

  // The API cannot work with any of these, so it is better to stop at once than on the first query.
  it.each([
    ['only spaces', '   '],
    ['not a URL', 'cocotta'],
    ['another scheme', `mysql://cocotta:${HIDDEN}@127.0.0.1:3306/cocotta`],
    ['http', `https://cocotta:${HIDDEN}@db.example.test/cocotta`],
    ['no host, as in a Unix socket', `postgres://cocotta:${HIDDEN}@/cocotta`],
    ['no database name', `postgres://cocotta:${HIDDEN}@127.0.0.1:5432`],
    ['only a slash for the database name', `postgres://cocotta:${HIDDEN}@127.0.0.1:5432/`],
    // A secret copied with the line break of `echo` is a common mistake. The URL parser would drop
    // it without a word, and the database would see another value than the one in the secret.
    ['a line break at the end', `postgres://cocotta:${HIDDEN}@127.0.0.1:5432/cocotta\n`],
    ['a space at the start', ` postgres://cocotta:${HIDDEN}@127.0.0.1:5432/cocotta`],
  ])('refuses %s with DATABASE_URL_INVALID', (_name, value) => {
    expect(codeOf(failureOf(value))).toBe(CODES.DATABASE_URL_INVALID);
  });

  // The URL carries the database password, and logs and Sentry keep whatever they are given.
  it.each([
    ['a URL that the parser rejects', `postgres://cocotta:${HIDDEN}@[not-a-host/cocotta`],
    ['a URL without a database name', `postgres://cocotta:${HIDDEN}@127.0.0.1:5432`],
    ['a URL with another scheme', `mysql://cocotta:${HIDDEN}@127.0.0.1:3306/cocotta`],
  ])('never repeats the URL or its password, for %s', (_name, value) => {
    const failure = failureOf(value);

    expect(failure).toBeInstanceOf(CodedError);
    const error = failure as CodedError;
    // The code is the whole message, and no cause travels with it: the error of `new URL()` would
    // carry the URL in its `input`.
    expect(error.message).toBe(CODES.DATABASE_URL_INVALID);
    expect(error.cause).toBeUndefined();
    for (const text of [error.message, String(error.stack), JSON.stringify(error)]) {
      expect(text).not.toContain(HIDDEN);
      expect(text).not.toContain('127.0.0.1');
    }
  });
});
