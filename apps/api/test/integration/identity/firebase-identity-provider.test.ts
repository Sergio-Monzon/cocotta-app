import { randomUUID } from 'node:crypto';

import type { TestingModule } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { IdentityProvider } from '../../../src/accounts/application/ports/identity-provider.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import {
  emulatorProjectId,
  idTokenClaims,
  startFirebaseAuthEmulator,
  startIdentity,
  unsignedToken,
  UNREACHABLE_EMULATOR,
  type FirebaseAuthEmulator,
} from '../support/firebase-auth.js';

// Only test values, for an emulator that keeps them in memory, with addresses of a domain that is
// reserved for examples (RFC 2606).
const PHRASE = 'fake-phrase-for-the-emulator';
const OTHER_PHRASE = 'another-fake-phrase-for-it';

function newUser(): { uid: string; email: string; password: string } {
  const uid = randomUUID();
  return { uid, email: `person-${uid}@example.com`, password: PHRASE };
}

/** What `promise` rejected with. */
async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('It did not fail.');
}

/** A coded error with `code`, and no cause: the error of Firebase keeps the email and the password. */
async function expectCoded(promise: Promise<unknown>, code: string): Promise<CodedError> {
  const failure = await failureOf(promise);
  expect(failure).toBeInstanceOf(CodedError);
  const error = failure as CodedError;
  expect(error.code).toBe(code);
  expect(error.message).toBe(code);
  expect(error.cause).toBeUndefined();
  return error;
}

/** The claims of a JWT, read without checking it: only to compare them with what the port says. */
function claimsOf(token: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8')) as Record<
    string,
    unknown
  >;
}

describe('FirebaseIdentityProvider, against the Auth emulator of Compose', () => {
  let emulator: FirebaseAuthEmulator | undefined;

  function started(): FirebaseAuthEmulator {
    if (emulator === undefined) throw new Error('No emulator: beforeAll did not finish.');
    return emulator;
  }

  beforeAll(async () => {
    emulator = await startFirebaseAuthEmulator();
  });

  afterAll(async () => {
    await emulator?.stop();
  });

  describe('when the emulator answers', () => {
    let moduleRef: TestingModule | undefined;
    let identity: IdentityProvider;

    beforeAll(async () => {
      ({ moduleRef, identity } = await startIdentity(started().projectId, started().host));
    });

    beforeEach(async () => {
      await started().clearAccounts();
    });

    afterAll(async () => {
      await moduleRef?.close();
      vi.unstubAllEnvs();
    });

    // The check before the API listens (ADR-0011): the emulator says that its user does not exist.
    it('starts, once Identity Platform answers the check of the connection', async () => {
      await expect(Promise.resolve(moduleRef?.init())).resolves.toBe(moduleRef);
    });

    it('creates the user with the uid that the API chose, and reads the token of its sign-in', async () => {
      const user = newUser();

      await expect(identity.createUser(user)).resolves.toBe(user.uid);
      const token = await started().signIn(user.email, user.password);

      // A new account has not verified its email yet (D-PASSWORD), and `auth_time` is when the
      // person typed the password, in seconds, which is what a recent sign-in is measured from.
      const claims = claimsOf(token);
      await expect(identity.verifyIdToken(token)).resolves.toEqual({
        uid: user.uid,
        emailVerified: false,
        signedInAt: new Date(Number(claims.auth_time) * 1000),
      });
    });

    // The API sends no email: the web asks Identity Platform for it (ADR-0011). The API only reads
    // the claim, from a token issued after the link was followed.
    it('says that the email is verified only in a token issued after its link was followed', async () => {
      const user = newUser();
      await identity.createUser(user);
      const before = await started().signIn(user.email, user.password);

      await started().verifyEmail(user.email, before);
      const after = await started().signIn(user.email, user.password);

      await expect(identity.verifyIdToken(before)).resolves.toMatchObject({ emailVerified: false });
      await expect(identity.verifyIdToken(after)).resolves.toMatchObject({ emailVerified: true });
    });

    it('refuses a session revoked after its sign-in, when asked to check', async () => {
      const user = newUser();
      await identity.createUser(user);
      const token = await started().signIn(user.email, user.password);
      const { signedInAt } = await identity.verifyIdToken(token, { checkRevoked: true });

      // Revoking counts in whole seconds, from the clock of the API: a sign-in in the same second
      // would still pass. So it waits for the second after the sign-in.
      await vi.waitFor(
        () => {
          expect(Date.now()).toBeGreaterThanOrEqual(signedInAt.getTime() + 1000);
        },
        { timeout: 10_000, interval: 100 },
      );
      await identity.revokeRefreshTokens(user.uid);

      await expectCoded(
        identity.verifyIdToken(token, { checkRevoked: true }),
        CODES.IDENTITY_TOKEN_REVOKED,
      );
      // With the emulator, the Admin SDK checks every token this way, also without `checkRevoked`,
      // because the emulator does not sign them. With Identity Platform, this token would still pass
      // for up to an hour (ADR-0011), and the guard refuses a deleted account by its row.
      await expectCoded(identity.verifyIdToken(token), CODES.IDENTITY_TOKEN_REVOKED);
    });

    it('refuses the session of a deleted user, when asked to check', async () => {
      const user = newUser();
      await identity.createUser(user);
      const token = await started().signIn(user.email, user.password);

      await identity.deleteUser(user.uid);

      await expectCoded(
        identity.verifyIdToken(token, { checkRevoked: true }),
        CODES.IDENTITY_TOKEN_REVOKED,
      );
      await expect(started().signIn(user.email, user.password)).rejects.toThrow('400');
    });

    it('refuses the session of a disabled user, when asked to check', async () => {
      const user = newUser();
      await identity.createUser(user);
      const token = await started().signIn(user.email, user.password);

      await started().disableUser(user.uid);

      await expectCoded(
        identity.verifyIdToken(token, { checkRevoked: true }),
        CODES.IDENTITY_TOKEN_REVOKED,
      );
    });

    it.each([
      ['a text that is not a token', 'not-a-token'],
      ['an empty text', ''],
    ])('refuses %s as invalid', async (_name, token) => {
      await expectCoded(identity.verifyIdToken(token), CODES.IDENTITY_TOKEN_INVALID);
    });

    // Its audience must be this project: a token of another project says nothing about our accounts.
    it('refuses a token of another project as invalid', async () => {
      const user = newUser();
      await identity.createUser(user);
      const now = Math.floor(Date.now() / 1000);
      const token = unsignedToken(
        idTokenClaims('demo-another', user.uid, { authTime: now, expiresAt: now + 3600 }),
      );

      await expectCoded(identity.verifyIdToken(token), CODES.IDENTITY_TOKEN_INVALID);
    });

    // A token lasts an hour. The web asks for a new one before that, so an expired one is a session
    // that nobody renewed.
    it('refuses an expired token as expired', async () => {
      const user = newUser();
      await identity.createUser(user);
      const twoHoursAgo = Math.floor(Date.now() / 1000) - 7200;
      const token = unsignedToken(
        idTokenClaims(started().projectId, user.uid, {
          authTime: twoHoursAgo,
          expiresAt: twoHoursAgo + 3600,
        }),
      );

      await expectCoded(identity.verifyIdToken(token), CODES.IDENTITY_TOKEN_EXPIRED);
    });

    // The sign-up says so in its answer (D-EMAILEXISTS), and the code is never spent for it.
    it('says that the email already has an account, without repeating it', async () => {
      const first = newUser();
      await identity.createUser(first);

      const error = await expectCoded(
        identity.createUser({ ...newUser(), email: first.email, password: OTHER_PHRASE }),
        CODES.IDENTITY_EMAIL_EXISTS,
      );

      for (const text of [error.message, String(error.stack), JSON.stringify(error)]) {
        expect(text).not.toContain(first.email);
      }
    });

    it('says that there is no user to delete or to revoke', async () => {
      const missing = randomUUID();

      await expectCoded(identity.deleteUser(missing), CODES.IDENTITY_USER_NOT_FOUND);
      await expectCoded(identity.revokeRefreshTokens(missing), CODES.IDENTITY_USER_NOT_FOUND);
    });

    // A uid is random and generated by the API, so the only way to meet it taken is a resend of the
    // SDK whose first answer was lost, and the sign-up then deletes that user (D-SIGNUPORPHAN).
    it('says that the uid already has a user', async () => {
      const first = newUser();
      await identity.createUser(first);

      await expectCoded(
        identity.createUser({ ...newUser(), uid: first.uid }),
        CODES.IDENTITY_UID_EXISTS,
      );
    });

    // Whatever else Identity Platform refuses has no code of its own, and ends in a 5xx that Sentry
    // sees: here, an email that the SDK refuses before sending, which the domain refuses first.
    it('answers anything else that it refuses with IDENTITY_PROVIDER_FAILED', async () => {
      await expectCoded(
        identity.createUser({ ...newUser(), email: 'not-an-email' }),
        CODES.IDENTITY_PROVIDER_FAILED,
      );
    });
  });

  describe('when the emulator does not answer', () => {
    let moduleRef: TestingModule | undefined;
    let identity: IdentityProvider;

    beforeAll(async () => {
      ({ moduleRef, identity } = await startIdentity(
        await emulatorProjectId(),
        UNREACHABLE_EMULATOR,
      ));
    });

    afterAll(async () => {
      await moduleRef?.close();
      vi.unstubAllEnvs();
    });

    // A network error is retried, and the third one keeps the API from listening (ADR-0011).
    it('does not start, after waiting a second twice to try again', async () => {
      const startedAt = Date.now();
      await expectCoded(Promise.resolve(moduleRef?.init()), CODES.IDENTITY_PROVIDER_UNAVAILABLE);
      // Two waits of a second, give or take the clock: without retries, it fails in milliseconds.
      expect(Date.now() - startedAt).toBeGreaterThanOrEqual(1900);
    });

    // A 503 for the person, and a report for us: nothing is wrong with their request.
    it('says that Identity Platform is unavailable, for every operation', async () => {
      const uid = randomUUID();
      const now = Math.floor(Date.now() / 1000);
      // Well formed, so that verifying it needs to ask the emulator about its user.
      const token = unsignedToken(
        idTokenClaims(await emulatorProjectId(), uid, { authTime: now, expiresAt: now + 3600 }),
      );

      await expectCoded(
        identity.createUser({ uid, email: `person-${uid}@example.com`, password: PHRASE }),
        CODES.IDENTITY_PROVIDER_UNAVAILABLE,
      );
      await expectCoded(
        identity.verifyIdToken(token, { checkRevoked: true }),
        CODES.IDENTITY_PROVIDER_UNAVAILABLE,
      );
      await expectCoded(identity.deleteUser(uid), CODES.IDENTITY_PROVIDER_UNAVAILABLE);
      await expectCoded(identity.revokeRefreshTokens(uid), CODES.IDENTITY_PROVIDER_UNAVAILABLE);
    });
  });
});
