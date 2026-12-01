import { CodedError } from '../errors/coded-error.js';
import { CODES } from '../errors/codes.js';

/**
 * `Bearer`, one space and a b64token, the characters of RFC 6750 (§ 2.1), with its `=` only at the
 * end. The scheme is not case-sensitive (RFC 7235, § 2.1). RFC 6750 allows more than one space; the
 * only client is our web, which sends one, so anything else is refused before the token is read.
 */
const BEARER = /^bearer ([A-Za-z0-9\-._~+/]+=*)$/i;

/**
 * The token of an `Authorization: Bearer <token>` header (ADR-0011), or a coded error that never
 * repeats the header: `AUTHORIZATION_MISSING` with no header, and `AUTHORIZATION_MALFORMED` with
 * anything else, also an empty value or more than one header.
 */
export function bearerTokenOf(header: string | string[] | undefined): string {
  if (header === undefined) throw new CodedError(CODES.AUTHORIZATION_MISSING);
  const token = typeof header === 'string' ? BEARER.exec(header)?.[1] : undefined;
  if (token === undefined) throw new CodedError(CODES.AUTHORIZATION_MALFORMED);
  return token;
}
