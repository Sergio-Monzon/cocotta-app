import { inspect } from 'node:util';

import { describe, expect, it } from 'vitest';

import {
  type FirebaseDemoAuth,
  FirebaseDemoUsers,
} from '../../../../src/accounts/adapters/identity/firebase-demo-users.js';
import { CodedError } from '../../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../../src/shared/errors/codes.js';

const PASSWORD = 'a password that must stay hidden';
const USER = { uid: 'uid-1', email: 'pruebas.uno@example.com', password: PASSWORD };

/** An error of the Admin SDK, which keeps the request that failed, with its password. */
function sdkError(code: string): Error {
  return Object.assign(new Error(`${code}: ${JSON.stringify(USER)}`), { code, request: USER });
}

function recordingAuth(failure?: Error) {
  const calls: unknown[][] = [];
  const answer = (name: string, ...args: unknown[]) => {
    calls.push([name, ...args]);
    return failure ? Promise.reject(failure) : Promise.resolve({ uid: USER.uid });
  };
  const auth: FirebaseDemoAuth = {
    getUser: (uid) => answer('getUser', uid),
    createUser: (properties) => answer('createUser', properties),
    updateUser: (uid, properties) => answer('updateUser', uid, properties),
    revokeRefreshTokens: (uid) => answer('revokeRefreshTokens', uid).then(() => undefined),
  } as FirebaseDemoAuth;
  return { auth, calls };
}

async function caught(work: Promise<unknown>): Promise<CodedError> {
  try {
    await work;
  } catch (error) {
    if (error instanceof CodedError) return error;
    throw error;
  }
  throw new Error('Expected a CodedError.');
}

describe('The demo users in Identity Platform, through the Admin SDK (T9)', () => {
  it('creates a user with its email already verified, and enabled', async () => {
    const { auth, calls } = recordingAuth();

    await new FirebaseDemoUsers(auth).create(USER);

    expect(calls).toEqual([['createUser', { ...USER, emailVerified: true, disabled: false }]]);
  });

  it('restores the email, the password, the verified email and the enabled user at once (D2)', async () => {
    const { auth, calls } = recordingAuth();

    await new FirebaseDemoUsers(auth).restore(USER);

    expect(calls).toEqual([
      [
        'updateUser',
        USER.uid,
        { email: USER.email, password: PASSWORD, emailVerified: true, disabled: false },
      ],
    ]);
  });

  it('changes only the password, and ends the sessions on their own', async () => {
    const { auth, calls } = recordingAuth();
    const users = new FirebaseDemoUsers(auth);

    await users.setPassword(USER.uid, PASSWORD);
    await users.revokeSessions(USER.uid);

    expect(calls).toEqual([
      ['updateUser', USER.uid, { password: PASSWORD }],
      ['revokeRefreshTokens', USER.uid],
    ]);
  });

  it('says whether the user exists, and lets any other failure through with its code', async () => {
    expect(await new FirebaseDemoUsers(recordingAuth().auth).exists(USER.uid)).toBe(true);
    expect(
      await new FirebaseDemoUsers(recordingAuth(sdkError('auth/user-not-found')).auth).exists(
        USER.uid,
      ),
    ).toBe(false);

    const failure = await caught(
      new FirebaseDemoUsers(recordingAuth(sdkError('app/network-error')).auth).exists(USER.uid),
    );
    expect(failure.code).toBe(CODES.IDENTITY_PROVIDER_UNAVAILABLE);
  });

  it('turns each failure into a coded error with no cause, so the password never leaves', async () => {
    const operations = (users: FirebaseDemoUsers) => [
      users.create(USER),
      users.restore(USER),
      users.setPassword(USER.uid, PASSWORD),
      users.revokeSessions(USER.uid),
    ];

    const failures = await Promise.all(
      operations(
        new FirebaseDemoUsers(recordingAuth(sdkError('auth/email-already-exists')).auth),
      ).map(caught),
    );

    for (const failure of failures) {
      expect(failure.code).toBe(CODES.IDENTITY_EMAIL_EXISTS);
      expect(failure.cause).toBeUndefined();
      expect(inspect(failure, { depth: null })).not.toContain(PASSWORD);
    }
  });
});
