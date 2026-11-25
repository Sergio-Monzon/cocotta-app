import { CodedError } from '../errors/coded-error.js';
import { CODES } from '../errors/codes.js';

// The connection string of the database: Compose sets it, and Cloud Run will read it from Secret
// Manager (ADR-0007). It carries the database password, so no error here repeats it. Each one is a
// `CodedError`, whose code is its whole message and names the variable, and none carries the error
// of `new URL()` as its cause, because that error keeps the URL in its `input`.

const SCHEMES = new Set(['postgres:', 'postgresql:']);

function parsed(value: string): URL | undefined {
  try {
    return new URL(value);
  } catch {
    return undefined;
  }
}

/**
 * Reads `DATABASE_URL`, or throws, so that the API does not start without a database it can use.
 * Not set or empty throws `DATABASE_URL_MISSING`. A value with spaces or a line break around it, or
 * that is not a `postgres:` or `postgresql:` URL with a host and a database name, throws
 * `DATABASE_URL_INVALID`. Anything else comes back unchanged, options such as `sslmode` included.
 */
export function parseDatabaseUrl(value: string | undefined): string {
  if (value === undefined || value === '') throw new CodedError(CODES.DATABASE_URL_MISSING);

  // `new URL()` drops the spaces and line breaks around a value without a word, but `pg` and Secret
  // Manager would keep them.
  const url = value.trim() === value ? parsed(value) : undefined;
  const database = url?.pathname.slice(1) ?? '';
  if (url === undefined || !SCHEMES.has(url.protocol) || url.hostname === '' || database === '') {
    throw new CodedError(CODES.DATABASE_URL_INVALID);
  }
  return value;
}
