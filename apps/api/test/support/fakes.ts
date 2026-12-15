import { vi } from 'vitest';

import type { AccountRepository } from '../../src/accounts/application/ports/account-repository.js';
import type {
  IdentityProvider,
  VerifiedIdentity,
  VerifyIdTokenOptions,
} from '../../src/accounts/application/ports/identity-provider.js';
import { CodedError } from '../../src/shared/errors/coded-error.js';
import { CODES } from '../../src/shared/errors/codes.js';

// Stand-ins for the two ports that the guard uses, for the tests that run without Docker. The
// integration tests use the real ones, against Postgres and the Auth emulator.

/**
 * What the fake provider says about each token it knows: who sent it, the code of the error that it
 * throws, or who sent it from a session that was revoked since. Identity Platform only sees that
 * revocation when asked with `checkRevoked`, and lets the token through otherwise, for up to the
 * hour that it lasts (ADR-0011), and so does this fake. The error is built when it is thrown, here,
 * as the adapter builds it: an error built in a test file would carry, in its stack, the lines of
 * that file, tokens included.
 */
export type FakeTokens = Record<
  string,
  VerifiedIdentity | { fails: string } | { revokedSession: VerifiedIdentity }
>;

/** Never called by the guard: it only verifies tokens. */
function notForTheGuard(): Promise<never> {
  return Promise.reject(new Error('The guard only verifies tokens.'));
}

/**
 * An identity provider that knows only `tokens`, and refuses any other as Identity Platform refuses a
 * token it did not issue. `verifyIdToken` is a spy, to see what the guard asked for.
 */
export function fakeIdentity(tokens: FakeTokens = {}) {
  const known = new Map(Object.entries(tokens));
  return {
    verifyIdToken: vi.fn(
      (
        token: string,
        { checkRevoked = false }: VerifyIdTokenOptions = {},
      ): Promise<VerifiedIdentity> => {
        const answer = known.get(token) ?? { fails: CODES.IDENTITY_TOKEN_INVALID };
        if ('fails' in answer) return Promise.reject(new CodedError(answer.fails));
        if (!('revokedSession' in answer)) return Promise.resolve(answer);
        return checkRevoked
          ? Promise.reject(new CodedError(CODES.IDENTITY_TOKEN_REVOKED))
          : Promise.resolve(answer.revokedSession);
      },
    ),
    createUser: vi.fn(notForTheGuard),
    // Typed as the port, so that a test of `DELETE /me` can make it resolve or fail.
    deleteUser: vi.fn<IdentityProvider['deleteUser']>(notForTheGuard),
    revokeRefreshTokens: vi.fn(notForTheGuard),
  } satisfies IdentityProvider;
}

/** The accounts table, with a row for each of `ids` and nothing else. `exists` is a spy. */
export function fakeAccounts(ids: readonly string[] = []) {
  return {
    exists: vi.fn((id: string): Promise<boolean> => Promise.resolve(ids.includes(id))),
  } satisfies AccountRepository;
}

/** What the provider says about a token of `uid`, signed in at a fixed instant. */
export function identityOf(uid: string, emailVerified: boolean): VerifiedIdentity {
  return { uid, emailVerified, signedInAt: new Date('2026-11-30T09:00:00Z') };
}
