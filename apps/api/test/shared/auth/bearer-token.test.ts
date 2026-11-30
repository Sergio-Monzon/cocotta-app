import { describe, expect, it } from 'vitest';

import { bearerTokenOf } from '../../../src/shared/auth/bearer-token.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';

// The shape of an ID token: three parts of base64url, joined by dots. Plainly not a real one.
const TOKEN = 'fake-header.fake-payload.fake-signature';

/** The coded error that `bearerTokenOf` throws for `header`, which never repeats the header. */
function refusal(header: string | string[] | undefined): CodedError {
  try {
    bearerTokenOf(header);
  } catch (error) {
    if (error instanceof CodedError) return error;
    throw error;
  }
  throw new Error('It accepted the header.');
}

describe('bearerTokenOf', () => {
  it('returns the token of `Bearer <token>`', () => {
    expect(bearerTokenOf(`Bearer ${TOKEN}`)).toBe(TOKEN);
  });

  // The scheme is not case-sensitive (RFC 7235, § 2.1); the token is.
  it.each(['bearer', 'BEARER', 'bEaReR'])('accepts the scheme written as %s', (scheme) => {
    expect(bearerTokenOf(`${scheme} ${TOKEN}`)).toBe(TOKEN);
  });

  // Every character of a b64token (RFC 6750, § 2.1), and the padding at its end.
  it('accepts every character that a token may have', () => {
    const token = 'AZaz09-._~+/==';

    expect(bearerTokenOf(`Bearer ${token}`)).toBe(token);
  });

  it('says that there is no header when there is none', () => {
    expect(refusal(undefined).code).toBe(CODES.AUTHORIZATION_MISSING);
  });

  it.each([
    ['an empty value', ''],
    ['only spaces', '   '],
    ['the scheme alone', 'Bearer'],
    ['the scheme and a space', 'Bearer '],
    ['another scheme', `Basic ${TOKEN}`],
    ['no space after the scheme', `Bearer${TOKEN}`],
    ['two spaces after the scheme', `Bearer  ${TOKEN}`],
    ['a tab instead of the space', `Bearer\t${TOKEN}`],
    ['a space before the scheme', ` Bearer ${TOKEN}`],
    ['a space after the token', `Bearer ${TOKEN} `],
    ['a space inside the token', 'Bearer abc def'],
    ['two tokens, comma-separated', `Bearer ${TOKEN}, Bearer ${TOKEN}`],
    ['a character that no token has', 'Bearer abc"def'],
    ['padding in the middle', 'Bearer abc=def'],
    ['only padding', 'Bearer ='],
    ['a character outside ASCII', 'Bearer abcñdef'],
    ['a line break', `Bearer ${TOKEN}\n`],
  ])('refuses %s as malformed', (_name, header) => {
    expect(refusal(header).code).toBe(CODES.AUTHORIZATION_MALFORMED);
  });

  // Node keeps only the first `Authorization` header, but the type allows a list.
  it('refuses more than one header as malformed', () => {
    expect(refusal([`Bearer ${TOKEN}`, `Bearer ${TOKEN}`]).code).toBe(
      CODES.AUTHORIZATION_MALFORMED,
    );
  });

  it('never repeats the header in its error', () => {
    const error = refusal(`Basic ${TOKEN}`);

    expect(error.message).toBe(CODES.AUTHORIZATION_MALFORMED);
    expect(error.cause).toBeUndefined();
    expect(JSON.stringify(error)).not.toContain(TOKEN);
    expect(String(error.stack)).not.toContain(TOKEN);
  });
});
