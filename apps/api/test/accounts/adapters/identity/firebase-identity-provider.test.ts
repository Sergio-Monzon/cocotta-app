import type { DecodedIdToken } from 'firebase-admin/auth';
import { describe, expect, it, vi } from 'vitest';

import {
  FirebaseIdentityProvider,
  type FirebaseAuth,
} from '../../../../src/accounts/adapters/identity/firebase-identity-provider.js';
import { CodedError } from '../../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../../src/shared/errors/codes.js';

const UID = 'a-uid-chosen-by-the-api';
const SIGNED_IN_AT = 1_795_000_000;
const FAILED = CODES.IDENTITY_PROVIDER_FAILED;

/** A token as the Admin SDK decodes it, signed in at `SIGNED_IN_AT`, in seconds. */
function decoded(claims: Partial<DecodedIdToken> = {}): DecodedIdToken {
  return {
    aud: 'demo-cocotta',
    auth_time: SIGNED_IN_AT,
    exp: SIGNED_IN_AT + 3600,
    firebase: { identities: {}, sign_in_provider: 'password' },
    iat: SIGNED_IN_AT,
    iss: 'https://securetoken.google.com/demo-cocotta',
    sub: UID,
    uid: UID,
    ...claims,
  };
}

function providerWith(token: DecodedIdToken): {
  identity: FirebaseIdentityProvider;
  verifyIdToken: ReturnType<typeof vi.fn>;
} {
  const verifyIdToken = vi.fn(() => Promise.resolve(token));
  const auth = {
    verifyIdToken,
    createUser: vi.fn(),
    deleteUser: vi.fn(),
    revokeRefreshTokens: vi.fn(),
  } as unknown as FirebaseAuth;
  return { identity: new FirebaseIdentityProvider(auth), verifyIdToken };
}

// With the emulator, the Admin SDK checks revocation on every token, so only these tests can show
// what the adapter asks Identity Platform for. The rest is tested against the emulator.
describe('FirebaseIdentityProvider', () => {
  // Checking revocation costs a request to Identity Platform each time: only deleting the account
  // and changing the alias ask for it (ADR-0011).
  it('asks Identity Platform whether the session was revoked only when told to', async () => {
    const { identity, verifyIdToken } = providerWith(decoded());

    await identity.verifyIdToken('a-token');
    await identity.verifyIdToken('a-token', {});
    await identity.verifyIdToken('a-token', { checkRevoked: true });

    expect(verifyIdToken.mock.calls).toEqual([
      ['a-token', false],
      ['a-token', false],
      ['a-token', true],
    ]);
  });

  it('reads the uid, whether the email is verified and when the person signed in', async () => {
    const { identity } = providerWith(decoded({ email_verified: true }));

    await expect(identity.verifyIdToken('a-token')).resolves.toEqual({
      uid: UID,
      emailVerified: true,
      signedInAt: new Date(SIGNED_IN_AT * 1000),
    });
  });

  // An account without an email has no claim at all. Only `true` lets the guard through (D-PASSWORD).
  it('takes a token without the claim as an email that is not verified', async () => {
    const { identity } = providerWith(decoded());

    await expect(identity.verifyIdToken('a-token')).resolves.toMatchObject({
      emailVerified: false,
    });
  });

  // What the emulator cannot be made to throw: a timeout, and errors that are not of Firebase.
  it.each([
    ['a timeout', { code: 'app/network-timeout' }, CODES.IDENTITY_PROVIDER_UNAVAILABLE],
    ['an error with no code', new TypeError('Cannot read properties of undefined'), FAILED],
    ['a code that is not a text', { code: 503 }, FAILED],
    ['something that is not an object', 'a text', FAILED],
  ])('turns %s into a coded error with no cause', async (_name, thrown, code) => {
    const auth = {
      verifyIdToken: vi.fn().mockRejectedValue(thrown),
      createUser: vi.fn().mockRejectedValue(thrown),
      deleteUser: vi.fn().mockRejectedValue(thrown),
      revokeRefreshTokens: vi.fn().mockRejectedValue(thrown),
    } as unknown as FirebaseAuth;
    const identity = new FirebaseIdentityProvider(auth);

    for (const call of [
      identity.verifyIdToken('a-token'),
      identity.createUser({ uid: UID, email: 'person@example.com', password: 'fake-phrase' }),
      identity.deleteUser(UID),
      identity.revokeRefreshTokens(UID),
    ]) {
      const error: unknown = await call.catch((rejection: unknown) => rejection);
      expect(error).toBeInstanceOf(CodedError);
      expect(error).toMatchObject({ code, message: code });
      expect((error as CodedError).cause).toBeUndefined();
    }
  });
});
