import { parseAlias } from '@cocotta/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SignUp, type SignUpCommand } from '../../../src/accounts/application/use-cases/sign-up.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import {
  fakeAccountIds,
  fakeCodeHash,
  fakeSignUpIdentity,
  fakeSignUpStore,
  fixedClock,
  type FakeInvitation,
} from '../../support/sign-up-fakes.js';

// Source: ADR-0011, «El alta con invitación, por la API»: the rules of the domain first, then one
// transaction that spends the code, reserves the key of the alias, inserts the account and creates
// the user in Identity Platform; the count of D-CODEATTEMPTS outside the transaction; and, if the
// commit fails, the user deleted again.

const NOW = new Date('2026-12-01T10:00:00Z');
const HOUR = 60 * 60 * 1000;

/** A code as a person types it, in lowercase and with its separators, and its canonical form. */
const WRITTEN_CODE = 'test-0000-0000-0000-0000-0001';
const CODE = 'TEST00000000000000000001';

const REQUEST: SignUpCommand = {
  invitationCode: WRITTEN_CODE,
  email: 'persona@example.com',
  password: 'fake-phrase-for-sign-up-tests',
  alias: 'Marta_Cocina',
  timeZone: 'europe/madrid',
};

function invitation(changes: Partial<FakeInvitation> = {}): FakeInvitation {
  return {
    createdAt: new Date(NOW.getTime() - HOUR),
    expiresAt: new Date(NOW.getTime() + HOUR),
    usedAt: null,
    takenEmailAttempts: 0,
    ...changes,
  };
}

let steps: string[];

beforeEach(() => {
  steps = [];
});

function signUpWith({
  invitations = { [CODE]: invitation() },
  createUser,
  deleteUser,
}: {
  invitations?: Record<string, FakeInvitation>;
  createUser?: string;
  deleteUser?: string;
} = {}) {
  const tables = fakeSignUpStore(steps, { invitations });
  const identity = fakeSignUpIdentity(steps, {
    ...(createUser === undefined ? {} : { createUser }),
    ...(deleteUser === undefined ? {} : { deleteUser }),
  });
  const signUp = new SignUp(
    identity,
    tables.store,
    fakeCodeHash,
    fakeAccountIds(),
    fixedClock(NOW),
  );
  return { signUp, tables, identity };
}

/** The code of what `promise` rejects with, which has to be a coded error with no cause. */
async function codeOfFailure(promise: Promise<unknown>): Promise<string> {
  const error = await promise.then(
    () => {
      throw new Error('The sign-up did not fail.');
    },
    (failure: unknown) => failure,
  );
  expect(error).toBeInstanceOf(CodedError);
  expect((error as CodedError).cause).toBeUndefined();
  return (error as CodedError).code;
}

describe('A sign-up that works', () => {
  it('returns the alias and the zone as they were stored', async () => {
    const { signUp } = signUpWith();

    await expect(signUp.execute(REQUEST)).resolves.toEqual({
      alias: 'marta_cocina',
      timeZone: 'Europe/Madrid',
    });
  });

  it('spends the code, reserves the key, inserts the account and creates the user, in that order, in one transaction', async () => {
    const { signUp } = signUpWith();

    await signUp.execute(REQUEST);

    expect(steps).toEqual(['begin', 'spend', 'reserve', 'insert', 'createUser', 'commit']);
  });

  it('keeps the account and the user under the same uid, which the API generated', async () => {
    const { signUp, tables, identity } = signUpWith();
    const key = parseAlias('marta_cocina');
    if (!key.ok) throw new Error('The alias of the test has to be valid.');

    await signUp.execute(REQUEST);

    expect(tables.accounts()).toEqual([
      {
        id: 'account-1',
        alias: 'marta_cocina',
        aliasKey: key.key,
        timeZone: 'Europe/Madrid',
        // D-ALIASFIRST: the sign-up counts as a change of the alias.
        aliasChangedAt: NOW,
      },
    ]);
    expect(tables.aliasKeys()).toEqual([key.key]);
    expect(identity.createUser).toHaveBeenCalledExactlyOnceWith({
      uid: 'account-1',
      email: REQUEST.email,
      password: REQUEST.password,
    });
  });

  it('finds the invitation by the hash of the canonical form of the code, and marks it used now', async () => {
    const { signUp, tables } = signUpWith();

    await signUp.execute(REQUEST);

    expect(tables.invitation(CODE)?.usedAt).toEqual(NOW);
  });
});

describe('The rules of the domain, before anything else (ADR-0011, step 1)', () => {
  it.each([
    ['a code without its form', { invitationCode: 'not-a-code' }, CODES.INVITATION_CODE_INVALID],
    ['an email without its shape', { email: 'persona@localhost' }, CODES.EMAIL_INVALID],
    ['a password of 14 characters', { password: 'fourteen-chars' }, CODES.PASSWORD_TOO_SHORT],
    ['a password of 4,097 characters', { password: 'x'.repeat(4097) }, CODES.PASSWORD_TOO_LONG],
    [
      'a password with «cocotta»',
      { password: 'my-cocotta-phrase-is-long' },
      CODES.PASSWORD_CONTAINS_CONTEXT,
    ],
    [
      'a password with the alias',
      { password: 'my-marta_cocina-is-long' },
      CODES.PASSWORD_CONTAINS_CONTEXT,
    ],
    [
      'a password with the email',
      { password: 'my-PERSONA-phrase-is-long' },
      CODES.PASSWORD_CONTAINS_CONTEXT,
    ],
    ['an alias with «@»', { alias: '@marta' }, CODES.ALIAS_INVALID_CHARACTERS],
    ['an alias of 2 characters', { alias: 'ma' }, CODES.ALIAS_TOO_SHORT],
    ['an alias of 25 characters', { alias: 'm'.repeat(25) }, CODES.ALIAS_TOO_LONG],
    ['an alias with two dots in a row', { alias: 'marta..c' }, CODES.ALIAS_MISPLACED_DOT],
    ['a reserved alias', { alias: 'cocotta_oficial' }, CODES.ALIAS_RESERVED],
    ['an offset as a zone', { timeZone: '+01:00' }, CODES.TIME_ZONE_INVALID],
  ])('refuses %s with its code, and touches nothing', async (_name, changes, code) => {
    const { signUp, identity } = signUpWith();

    expect(await codeOfFailure(signUp.execute({ ...REQUEST, ...changes }))).toBe(code);
    expect(steps).toEqual([]);
    expect(identity.createUser).not.toHaveBeenCalled();
  });

  it('answers the first rule that fails: the code, the email, the password, the alias, the zone', async () => {
    const { signUp } = signUpWith();
    const allWrong = {
      invitationCode: 'not-a-code',
      email: 'persona',
      password: 'short',
      alias: '@',
      timeZone: '+01:00',
    };

    const codes = [
      await codeOfFailure(signUp.execute(allWrong)),
      await codeOfFailure(signUp.execute({ ...allWrong, invitationCode: WRITTEN_CODE })),
      await codeOfFailure(
        signUp.execute({ ...allWrong, invitationCode: WRITTEN_CODE, email: REQUEST.email }),
      ),
      await codeOfFailure(
        signUp.execute({ ...REQUEST, alias: allWrong.alias, timeZone: allWrong.timeZone }),
      ),
      await codeOfFailure(signUp.execute({ ...REQUEST, timeZone: allWrong.timeZone })),
    ];

    expect(codes).toEqual([
      CODES.INVITATION_CODE_INVALID,
      CODES.EMAIL_INVALID,
      CODES.PASSWORD_TOO_SHORT,
      CODES.ALIAS_INVALID_CHARACTERS,
      CODES.TIME_ZONE_INVALID,
    ]);
  });
});

describe('An invitation that does not sign anyone up', () => {
  it.each([
    ['used', { usedAt: new Date(NOW.getTime() - HOUR) }, CODES.INVITATION_USED],
    [
      'spent by three emails that had an account',
      { takenEmailAttempts: 3 },
      CODES.INVITATION_SPENT,
    ],
    ['expired', { expiresAt: NOW }, CODES.INVITATION_EXPIRED],
    // The script of T9 wrote it with a clock ahead of the API's: it will work in a moment.
    [
      'created after now',
      { createdAt: new Date(NOW.getTime() + 1000) },
      CODES.INVITATION_CODE_INVALID,
    ],
  ])('answers %s, and rolls back', async (_name, changes, code) => {
    const { signUp, identity } = signUpWith({ invitations: { [CODE]: invitation(changes) } });

    expect(await codeOfFailure(signUp.execute(REQUEST))).toBe(code);
    expect(steps).toEqual(['begin', 'spend', 'find', 'rollback']);
    expect(identity.createUser).not.toHaveBeenCalled();
  });

  it('answers that the code is not valid when no invitation has it', async () => {
    const { signUp } = signUpWith({ invitations: {} });

    expect(await codeOfFailure(signUp.execute(REQUEST))).toBe(CODES.INVITATION_CODE_INVALID);
    expect(steps).toEqual(['begin', 'spend', 'find', 'rollback']);
  });

  // D-INVITECODE and ADR-0011: used, spent, expired, in that order, so that one answer is enough.
  it('says used before spent, and spent before expired', async () => {
    const usedAndExpired = invitation({ usedAt: new Date(NOW.getTime() - HOUR), expiresAt: NOW });
    const spentAndExpired = invitation({ takenEmailAttempts: 3, expiresAt: NOW });

    const used = signUpWith({ invitations: { [CODE]: usedAndExpired } }).signUp;
    const spent = signUpWith({ invitations: { [CODE]: spentAndExpired } }).signUp;

    expect(await codeOfFailure(used.execute(REQUEST))).toBe(CODES.INVITATION_USED);
    expect(await codeOfFailure(spent.execute(REQUEST))).toBe(CODES.INVITATION_SPENT);
  });
});

describe('An alias whose key is taken (ADR-0013)', () => {
  it('answers that it is not available, rolls back and leaves the code unspent', async () => {
    const other = 'TEST00000000000000000002';
    const { signUp, tables, identity } = signUpWith({
      invitations: { [CODE]: invitation(), [other]: invitation() },
    });
    await signUp.execute({ ...REQUEST, invitationCode: other });
    steps.length = 0;

    // «rn» reads as «m»: the same key as the alias of the first sign-up.
    const confusable = { ...REQUEST, alias: 'rnarta_cocina', email: 'otra@example.com' };

    expect(await codeOfFailure(signUp.execute(confusable))).toBe(CODES.ALIAS_UNAVAILABLE);
    expect(steps).toEqual(['begin', 'spend', 'reserve', 'rollback']);
    expect(tables.invitation(CODE)?.usedAt).toBeNull();
    expect(identity.createUser).toHaveBeenCalledOnce();
  });
});

describe('An email that already has an account (D-EMAILEXISTS, D-CODEATTEMPTS)', () => {
  it('rolls back, and then counts the attempt outside the transaction', async () => {
    const { signUp, tables } = signUpWith({ createUser: CODES.IDENTITY_EMAIL_EXISTS });

    expect(await codeOfFailure(signUp.execute(REQUEST))).toBe(CODES.IDENTITY_EMAIL_EXISTS);
    expect(steps).toEqual([
      'begin',
      'spend',
      'reserve',
      'insert',
      'createUser',
      'rollback',
      'count',
    ]);
    expect(tables.invitation(CODE)).toMatchObject({ usedAt: null, takenEmailAttempts: 1 });
    expect(tables.accounts()).toEqual([]);
    expect(tables.aliasKeys()).toEqual([]);
  });

  it('answers both errors at the third attempt, which spends the code', async () => {
    const { signUp, tables } = signUpWith({ createUser: CODES.IDENTITY_EMAIL_EXISTS });

    const codes = [
      await codeOfFailure(signUp.execute(REQUEST)),
      await codeOfFailure(signUp.execute(REQUEST)),
      await codeOfFailure(signUp.execute(REQUEST)),
      await codeOfFailure(signUp.execute(REQUEST)),
    ];

    expect(codes).toEqual([
      CODES.IDENTITY_EMAIL_EXISTS,
      CODES.IDENTITY_EMAIL_EXISTS,
      CODES.IDENTITY_EMAIL_EXISTS_INVITATION_SPENT,
      // Spent: the fourth does not get as far as Identity Platform.
      CODES.INVITATION_SPENT,
    ]);
    expect(tables.invitation(CODE)?.takenEmailAttempts).toBe(3);
  });

  it('answers only the email error if the code was used meanwhile', async () => {
    const { signUp, tables } = signUpWith({ createUser: CODES.IDENTITY_EMAIL_EXISTS });
    tables.store.countTakenEmailAttempt.mockResolvedValueOnce(undefined);

    expect(await codeOfFailure(signUp.execute(REQUEST))).toBe(CODES.IDENTITY_EMAIL_EXISTS);
  });

  it('does not count a refusal of Identity Platform for another reason, nor deletes anything', async () => {
    const { signUp, tables, identity } = signUpWith({ createUser: CODES.IDENTITY_PROVIDER_FAILED });

    expect(await codeOfFailure(signUp.execute(REQUEST))).toBe(CODES.IDENTITY_PROVIDER_FAILED);
    expect(steps).toEqual(['begin', 'spend', 'reserve', 'insert', 'createUser', 'rollback']);
    expect(tables.store.countTakenEmailAttempt).not.toHaveBeenCalled();
    expect(identity.deleteUser).not.toHaveBeenCalled();
    expect(tables.invitation(CODE)).toMatchObject({ usedAt: null, takenEmailAttempts: 0 });
  });

  it('deletes nothing when the email already has an account: that user is someone else’s', async () => {
    const { signUp, identity } = signUpWith({ createUser: CODES.IDENTITY_EMAIL_EXISTS });

    await codeOfFailure(signUp.execute(REQUEST));

    expect(identity.deleteUser).not.toHaveBeenCalled();
  });
});

// D-SIGNUPORPHAN: Identity Platform may have created the user without the API knowing: with no
// answer at all, or when the SDK resent the request after losing the first answer, and the resend
// found the uid taken by the user that the first one created. That uid is the one this sign-up
// generated, so deleting it can only delete this sign-up's user.
describe.each([
  ['does not answer createUser', CODES.IDENTITY_PROVIDER_UNAVAILABLE],
  ['answers that the uid of createUser is taken', CODES.IDENTITY_UID_EXISTS],
])('Identity Platform that %s (D-SIGNUPORPHAN)', (_name, createUser) => {
  it('rolls back, then deletes the user by the same uid, and answers that it did not answer', async () => {
    const { signUp, tables, identity } = signUpWith({ createUser });

    expect(await codeOfFailure(signUp.execute(REQUEST))).toBe(CODES.IDENTITY_PROVIDER_UNAVAILABLE);
    expect(steps).toEqual([
      'begin',
      'spend',
      'reserve',
      'insert',
      'createUser',
      'rollback',
      'deleteUser',
    ]);
    const [created] = identity.createUser.mock.calls[0] ?? [];
    expect(identity.deleteUser).toHaveBeenCalledExactlyOnceWith(created?.uid);
    // Not the email's fault: the attempt does not count.
    expect(tables.store.countTakenEmailAttempt).not.toHaveBeenCalled();
    expect(tables.invitation(CODE)).toMatchObject({ usedAt: null, takenEmailAttempts: 0 });
    expect(tables.accounts()).toEqual([]);
  });

  it('answers the same when Identity Platform never created the user', async () => {
    const { signUp } = signUpWith({ createUser, deleteUser: CODES.IDENTITY_USER_NOT_FOUND });

    expect(await codeOfFailure(signUp.execute(REQUEST))).toBe(CODES.IDENTITY_PROVIDER_UNAVAILABLE);
    expect(steps.at(-1)).toBe('deleteUser');
  });

  it.each([CODES.IDENTITY_PROVIDER_UNAVAILABLE, CODES.IDENTITY_PROVIDER_FAILED])(
    'only says so, for Sentry, when the deletion fails too, with %s',
    async (code) => {
      const { signUp } = signUpWith({ createUser, deleteUser: code });

      expect(await codeOfFailure(signUp.execute(REQUEST))).toBe(CODES.SIGNUP_USER_ORPHANED);
      expect(steps.at(-1)).toBe('deleteUser');
    },
  );
});

describe('A commit that fails after the user was created (ADR-0011, step 4)', () => {
  it('deletes the user again, and answers that nothing was kept', async () => {
    const { signUp, tables, identity } = signUpWith();
    tables.failNextCommit();

    expect(await codeOfFailure(signUp.execute(REQUEST))).toBe(CODES.SIGNUP_NOT_COMMITTED);
    expect(steps).toEqual([
      'begin',
      'spend',
      'reserve',
      'insert',
      'createUser',
      'commit failed',
      'deleteUser',
    ]);
    expect(identity.deleteUser).toHaveBeenCalledExactlyOnceWith('account-1');
    expect(tables.accounts()).toEqual([]);
  });

  it('only says so, for Sentry, if the user cannot be deleted either', async () => {
    const { signUp, tables } = signUpWith({ deleteUser: CODES.IDENTITY_PROVIDER_UNAVAILABLE });
    tables.failNextCommit();

    expect(await codeOfFailure(signUp.execute(REQUEST))).toBe(CODES.SIGNUP_USER_ORPHANED);
    expect(steps.at(-1)).toBe('deleteUser');
  });
});

// The PO, on 1/12/2026 (ADR-0011): each sign-up holds a connection of the pool while Identity
// Platform answers, so an instance runs two at most, and refuses the next one with a 503.
describe('At most two sign-ups at a time', () => {
  const SECOND = 'TEST00000000000000000002';
  const THIRD = 'TEST00000000000000000003';

  /** Sign-ups whose user Identity Platform creates, or refuses, only when the test says so. */
  function slowSignUps() {
    const { signUp, tables, identity } = signUpWith({
      invitations: { [CODE]: invitation(), [SECOND]: invitation(), [THIRD]: invitation() },
    });
    const pending: { resolve: () => void; reject: () => void }[] = [];
    identity.createUser.mockImplementation(({ uid }) => {
      steps.push('createUser');
      return new Promise<string>((resolve, reject) => {
        pending.push({
          resolve: () => {
            resolve(uid);
          },
          reject: () => {
            reject(new CodedError(CODES.IDENTITY_PROVIDER_UNAVAILABLE));
          },
        });
      });
    });
    // Each one with its own alias, which the one before may have taken already.
    const start = (invitationCode: string) =>
      signUp.execute({ ...REQUEST, invitationCode, alias: `marta_${invitationCode.slice(-1)}` });
    const waitingFor = (count: number) =>
      vi.waitFor(() => {
        expect(pending).toHaveLength(count);
      });
    return { start, tables, pending, waitingFor };
  }

  it('refuses a third one while two wait for Identity Platform, before it touches the store', async () => {
    const { start, tables, pending, waitingFor } = slowSignUps();
    const running = [start(CODE), start(SECOND)];
    await waitingFor(2);

    expect(await codeOfFailure(start(THIRD))).toBe(CODES.SIGNUP_BUSY);
    expect(steps.filter((step) => step === 'begin')).toHaveLength(2);
    // Not an attempt of D-CODEATTEMPTS: its invitation is as it was.
    expect(tables.invitation(THIRD)).toMatchObject({ usedAt: null, takenEmailAttempts: 0 });

    for (const call of pending) call.resolve();
    await Promise.all(running);
  });

  it.each([
    ['works', 'resolve'],
    ['fails', 'reject'],
  ] as const)('takes a new one as soon as one of the two %s', async (_name, end) => {
    const { start, pending, waitingFor } = slowSignUps();
    const [first, second] = [start(CODE), start(SECOND)];
    await waitingFor(2);

    pending[0]?.[end]();
    await Promise.allSettled([first]);
    const third = start(THIRD);
    await waitingFor(3);

    for (const call of pending.slice(1)) call.resolve();
    await expect(Promise.all([second, third])).resolves.toHaveLength(2);
  });

  it.each([
    ['an invitation that does not work', { invitations: {} }],
    ['an email that has an account', { createUser: CODES.IDENTITY_EMAIL_EXISTS }],
    [
      'an Identity Platform that does not answer',
      { createUser: CODES.IDENTITY_PROVIDER_UNAVAILABLE },
    ],
    ['a commit that fails', {}],
    ['a user that cannot be deleted again', { deleteUser: CODES.IDENTITY_PROVIDER_UNAVAILABLE }],
  ])('frees the slot of a sign-up that fails with %s', async (_name, options) => {
    const { signUp, tables } = signUpWith(options);
    // Only the cases that get as far as the commit reach it.
    tables.failNextCommit();

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await expect(signUp.execute(REQUEST)).rejects.toBeInstanceOf(CodedError);
    }
    expect(steps.filter((step) => step === 'begin')).toHaveLength(3);
  });

  it('frees the slot of a sign-up whose store throws an error that has no code', async () => {
    const { signUp, tables } = signUpWith();
    vi.spyOn(tables.store, 'inTransaction').mockRejectedValue(new Error('No connection.'));

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await expect(signUp.execute(REQUEST)).rejects.toThrow('No connection.');
    }
  });
});
