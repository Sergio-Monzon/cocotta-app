import type { DecodedIdToken } from 'firebase-admin/auth';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  FirebaseIdentityProvider,
  type FirebaseAuth,
} from '../../../../src/accounts/adapters/identity/firebase-identity-provider.js';
import { CodedError } from '../../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../../src/shared/errors/codes.js';
import {
  GOOGLE_KEYS_URL,
  idToken,
  MALFORMED_TOKENS,
  startOfflineIdentityPlatform,
  type FakeGoogle,
  type GoogleAnswer,
  type OfflineIdentityPlatform,
} from '../../../support/identity-platform.js';

const UID = 'a-uid-chosen-by-the-api';
const SIGNED_IN_AT = 1_795_000_000;
const FAILED = CODES.IDENTITY_PROVIDER_FAILED;
const INVALID = CODES.IDENTITY_TOKEN_INVALID;
const UNAVAILABLE = CODES.IDENTITY_PROVIDER_UNAVAILABLE;
const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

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
// what the adapter asks Identity Platform for. The rest is tested against the emulator, except what
// only Identity Platform does, which goes through the Admin SDK with a fake Google, below.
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
    ['an error with no code', new Error('Something broke'), FAILED],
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

  // What the SDK throws, with no code, on a token whose payload is not a JSON object (JD-2): only
  // `verifyIdToken` reads what a client sent, so only there is it the client's mistake.
  it.each([
    ['a SyntaxError', new SyntaxError('Unexpected token')],
    ['a TypeError', new TypeError("Cannot read properties of null (reading 'aud')")],
  ])(
    'takes %s with no code as an invalid token, only when verifying one',
    async (_name, thrown) => {
      const auth = {
        verifyIdToken: vi.fn().mockRejectedValue(thrown),
        createUser: vi.fn().mockRejectedValue(thrown),
        deleteUser: vi.fn().mockRejectedValue(thrown),
        revokeRefreshTokens: vi.fn().mockRejectedValue(thrown),
      } as unknown as FirebaseAuth;
      const identity = new FirebaseIdentityProvider(auth);

      await expect(identity.verifyIdToken('a-token')).rejects.toStrictEqual(
        new CodedError(INVALID),
      );
      for (const call of [
        identity.createUser({ uid: UID, email: 'person@example.com', password: 'fake-phrase' }),
        identity.deleteUser(UID),
        identity.revokeRefreshTokens(UID),
      ]) {
        await expect(call).rejects.toStrictEqual(new CodedError(FAILED));
      }
    },
  );

  // `auth/argument-error` is a bad token, and also a failure to fetch the keys of Google (JD-1):
  // only the start of its message tells them apart. The tests through the SDK, below, pin the texts
  // of 14.5.1. These two are what it cannot be made to throw here, as a request that timed out.
  it.each([
    ['an error with no message', INVALID, { code: 'auth/argument-error' }],
    [
      'a request for the keys that timed out',
      UNAVAILABLE,
      Object.assign(new Error('Error while making request: connect ETIMEDOUT.'), {
        code: 'auth/argument-error',
      }),
    ],
  ])('turns an auth/argument-error that is %s into %s', async (_name, code, thrown) => {
    const auth = { verifyIdToken: vi.fn().mockRejectedValue(thrown) } as unknown as FirebaseAuth;

    await expect(new FirebaseIdentityProvider(auth).verifyIdToken('a-token')).rejects.toStrictEqual(
      new CodedError(code),
    );
  });

  // D-VERIFYDEADLINE: Google can accept the connection for its keys and never answer, and the SDK has
  // no deadline of its own for that request, so the verification, and the request to the guard with
  // it, would wait as long as the connection lasts. Fake timers, from 0, run the deadline.
  describe('the deadline of a verification', () => {
    beforeEach(() => {
      vi.useFakeTimers({ now: 0 });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    function providerThatAnswers(
      verifyIdToken: ReturnType<typeof vi.fn>,
    ): FirebaseIdentityProvider {
      return new FirebaseIdentityProvider({ verifyIdToken } as unknown as FirebaseAuth);
    }

    // With `checkRevoked`, the SDK also asks Identity Platform for the user inside the same call, so
    // the same deadline covers both requests.
    it.each([
      ['without asking about the session', {}],
      ['asking whether the session was revoked', { checkRevoked: true }],
    ])(
      'says that Identity Platform is unavailable after 10 s with no answer, %s',
      async (_name, options) => {
        const identity = providerThatAnswers(vi.fn(() => new Promise(() => undefined)));
        let settled = false;
        const outcome = identity.verifyIdToken('a-token', options).catch((error: unknown) => error);
        void outcome.finally(() => (settled = true));

        await vi.advanceTimersByTimeAsync(9_999);
        expect(settled).toBe(false);
        await vi.advanceTimersByTimeAsync(1);

        const error = await outcome;
        expect(error).toStrictEqual(new CodedError(UNAVAILABLE));
        expect((error as CodedError).cause).toBeUndefined();
      },
    );

    it('answers a verification that ends in time, and leaves no timer running', async () => {
      const identity = providerThatAnswers(
        vi.fn(() => new Promise((resolve) => setTimeout(resolve, 9_999, decoded()))),
      );

      const outcome = identity.verifyIdToken('a-token');
      await vi.advanceTimersByTimeAsync(9_999);

      await expect(outcome).resolves.toMatchObject({ uid: UID });
      expect(vi.getTimerCount()).toBe(0);
    });

    it('still translates an error that arrives in time', async () => {
      const identity = providerThatAnswers(
        vi.fn().mockRejectedValue({ code: 'auth/id-token-expired' }),
      );

      await expect(identity.verifyIdToken('a-token')).rejects.toStrictEqual(
        new CodedError(CODES.IDENTITY_TOKEN_EXPIRED),
      );
      expect(vi.getTimerCount()).toBe(0);
    });

    // The abandoned verification only reads, so it may go on: whatever it ends with is ignored.
    it('ignores how an abandoned verification ends later', async () => {
      const identity = providerThatAnswers(
        vi.fn(
          () =>
            new Promise((_, reject) => setTimeout(reject, 30_000, { code: 'auth/argument-error' })),
        ),
      );

      const outcome = identity.verifyIdToken('a-token').catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(30_000);

      expect(await outcome).toStrictEqual(new CodedError(UNAVAILABLE));
    });
  });

  // Through the Admin SDK as it runs with Identity Platform, with a fake Google in memory, because
  // the emulator neither signs its tokens nor fetches keys. What the SDK throws in each case is its
  // own, from `firebase-admin` 14.5.1, so these tests fail if a new version throws something else.
  describe('through the Admin SDK, with Identity Platform and no network', () => {
    let platform: OfflineIdentityPlatform | undefined;
    let identity: FirebaseIdentityProvider;

    function google(): FakeGoogle {
      if (platform === undefined) throw new Error('beforeAll did not finish.');
      return platform.google;
    }

    beforeAll(() => {
      platform = startOfflineIdentityPlatform();
      identity = new FirebaseIdentityProvider(platform.auth);
    });

    afterAll(async () => {
      await platform?.stop();
    });

    beforeEach(() => {
      google().answer('its keys');
      google().requests.length = 0;
    });

    it('accepts a token signed with a key that Google publishes, after fetching it', async () => {
      await expect(identity.verifyIdToken(idToken(UID))).resolves.toMatchObject({
        uid: UID,
        emailVerified: true,
      });
      expect(google().requests).toEqual([GOOGLE_KEYS_URL]);
    });

    // JD-1. Without the keys, the SDK cannot tell a good token from a bad one: the person did
    // nothing wrong, so it is a 503 that Sentry sees, not a 401 that signs everyone out unseen.
    it.each([
      ['no connection', 'no connection'],
      ['a 500', { status: 500, contentType: 'text/plain', body: 'Internal Server Error' }],
      ['an answer that is not JSON', { status: 200, contentType: 'text/html', body: '<html>' }],
    ] satisfies [string, GoogleAnswer][])(
      'says that Identity Platform is unavailable when Google answers its keys with %s',
      async (_name, answer) => {
        google().answer(answer);

        await expect(identity.verifyIdToken(idToken(UID))).rejects.toStrictEqual(
          new CodedError(UNAVAILABLE),
        );
        expect(google().requests).toEqual([GOOGLE_KEYS_URL]);
      },
    );

    // A failure to fetch the keys is told apart by how the message of the SDK starts. A token can
    // put that text in a claim, which the SDK quotes, but never at the start, or it would be a 503.
    it.each([
      ['a kid that Google does not publish', idToken(UID, { kid: 'a-kid-that-nobody-publishes' })],
      ['a signature of another key', idToken(UID, { signedBy: 'someone else' })],
      [
        'an audience that reads like a failure to fetch the keys',
        idToken(UID, { claims: { aud: 'Error while making request: connect ECONNREFUSED' } }),
      ],
    ])('still refuses a token with %s as invalid', async (_name, token) => {
      await expect(identity.verifyIdToken(token)).rejects.toStrictEqual(new CodedError(INVALID));
    });

    // JD-2. Anyone can send these, so they must not end in a 500 and a report to Sentry each.
    it.each(MALFORMED_TOKENS)(
      'refuses a token with %s as invalid, without fetching any key',
      async (_name, token) => {
        await expect(identity.verifyIdToken(token)).rejects.toStrictEqual(new CodedError(INVALID));
        expect(google().requests).toEqual([]);
      },
    );
  });

  // The check before the API listens (ADR-0011). Fake timers, from 0, run the waits and deadlines.
  describe('checkConnection', () => {
    beforeEach(() => {
      vi.useFakeTimers({ now: 0 });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    /** What the check rejected with, or `undefined`, and when it ended, in milliseconds. */
    async function check(getUser: ReturnType<typeof vi.fn>): Promise<[unknown, number]> {
      const identity = new FirebaseIdentityProvider({ getUser } as unknown as FirebaseAuth);
      const outcome = identity.checkConnection().catch((error: unknown) => error);
      await vi.runAllTimersAsync();
      const error = await outcome;
      expect((error as CodedError | undefined)?.cause).toBeUndefined();
      return [error, Date.now()];
    }

    it.each([
      ['that the user does not exist', vi.fn().mockRejectedValue({ code: 'auth/user-not-found' })],
      ['with the user', vi.fn().mockResolvedValue({ uid: 'cannot-happen' })],
    ])('passes at once when Identity Platform answers %s', async (_name, getUser) => {
      await expect(check(getUser)).resolves.toEqual([undefined, 0]);
      expect(getUser).toHaveBeenCalledExactlyOnceWith(expect.not.stringMatching(UUID));
    });

    it('retries a request that gets no answer, a second later, and passes when one does', async () => {
      const getUser = vi
        .fn()
        .mockRejectedValueOnce({ code: 'app/network-timeout' })
        .mockRejectedValueOnce({ code: 'app/network-error' })
        .mockRejectedValueOnce({ code: 'auth/user-not-found' });

      await expect(check(getUser)).resolves.toEqual([undefined, 2000]);
      expect(getUser).toHaveBeenCalledTimes(3);
    });

    it('gives up after three requests that hang, each cut at 10 s: 32 s at most', async () => {
      const getUser = vi.fn(() => new Promise(() => undefined));

      await expect(check(getUser)).resolves.toStrictEqual([new CodedError(UNAVAILABLE), 32_000]);
      expect(getUser).toHaveBeenCalledTimes(3);
    });

    // A permission, a project or a credential would not change by trying again.
    it.each(['auth/insufficient-permission', 'auth/project-not-found', 'app/invalid-credential'])(
      'fails at once, with no retry, on %s',
      async (code) => {
        const getUser = vi.fn().mockRejectedValue({ code });

        await expect(check(getUser)).resolves.toStrictEqual([new CodedError(FAILED), 0]);
        expect(getUser).toHaveBeenCalledOnce();
      },
    );
  });
});
