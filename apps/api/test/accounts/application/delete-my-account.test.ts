import { describe, expect, it, vi } from 'vitest';

import type { AccountPhotos } from '../../../src/accounts/application/ports/account-photos.js';
import type { AccountSettingsStore } from '../../../src/accounts/application/ports/account-settings-store.js';
import { DeleteMyAccount } from '../../../src/accounts/application/use-cases/delete-my-account.js';
import type { SignedInAccount } from '../../../src/shared/auth/signed-in-account.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import {
  fakeAccountSettingsStore,
  keyOf,
  settingsOf,
} from '../../support/account-settings-fakes.js';
import { fakeSignUpIdentity } from '../../support/sign-up-fakes.js';

const ANA = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
const BEA = '0b9d2c4e-1f3a-4d5b-8c6e-7a9f0e1d2c3b';

const ANA_SESSION: SignedInAccount = {
  id: ANA,
  emailVerified: true,
  signedInAt: new Date('2026-12-08T10:00:00Z'),
};

/** The photos of an account, which write their step, or fail with `fails`. */
function fakePhotos(steps: string[], { fails }: { fails?: string } = {}) {
  return {
    deleteAllOf: vi.fn((): Promise<void> => {
      steps.push('photos');
      return fails === undefined ? Promise.resolve() : Promise.reject(new CodedError(fails));
    }),
  } satisfies AccountPhotos;
}

function start({
  protectedAccount = false,
  deleteUser,
  photosFail,
}: { protectedAccount?: boolean; deleteUser?: string; photosFail?: string } = {}) {
  const steps: string[] = [];
  const tables = fakeAccountSettingsStore(
    {
      [ANA]: settingsOf('ana_cocina', { protected: protectedAccount }),
      [BEA]: settingsOf('bea_horno'),
    },
    steps,
  );
  const identity = fakeSignUpIdentity(steps, deleteUser === undefined ? {} : { deleteUser });
  const photos = fakePhotos(steps, photosFail === undefined ? {} : { fails: photosFail });
  return {
    steps,
    tables,
    identity,
    photos,
    deleteMyAccount: (store: AccountSettingsStore = tables.store) =>
      new DeleteMyAccount(store, photos, identity),
  };
}

// `DELETE /me` (ADR-0011, «Borrar la cuenta», D-DELETE). The guard already asked for a session that
// was not revoked and a recent sign-in (D-DELETERECENT), so the use case only receives the account.
describe('DeleteMyAccount', () => {
  it('deletes the photos, the row and then the user, all before the commit', async () => {
    const { steps, tables, identity, photos, deleteMyAccount } = start();

    await deleteMyAccount().execute(ANA_SESSION);

    expect(steps).toEqual(['begin', 'lock', 'photos', 'delete', 'deleteUser', 'commit']);
    expect(tables.account(ANA)).toBeUndefined();
    expect(identity.deleteUser).toHaveBeenCalledExactlyOnceWith(ANA);
    expect(photos.deleteAllOf).toHaveBeenCalledExactlyOnceWith(ANA);
  });

  // ADR-0013 § 6: the alias of a deleted account is never freed.
  it('leaves the key of its alias in the table, retired, and every other account as it was', async () => {
    const { tables, deleteMyAccount } = start();

    await deleteMyAccount().execute(ANA_SESSION);

    expect(tables.aliasKeys()).toEqual(
      expect.arrayContaining([keyOf('ana_cocina'), keyOf('bea_horno')]),
    );
    expect(tables.account(BEA)).toEqual(settingsOf('bea_horno'));
  });

  // D-DELETE, D-READMEALIAS: the flag is part of the row, so it is read under the same lock.
  it('refuses the README account with its own code, before touching anything', async () => {
    const { steps, tables, identity, photos, deleteMyAccount } = start({ protectedAccount: true });

    await expect(deleteMyAccount().execute(ANA_SESSION)).rejects.toThrow(
      new CodedError(CODES.ACCOUNT_PROTECTED),
    );
    expect(steps).toEqual(['begin', 'lock', 'rollback']);
    expect(tables.account(ANA)).toBeDefined();
    expect(identity.deleteUser).not.toHaveBeenCalled();
    expect(photos.deleteAllOf).not.toHaveBeenCalled();
  });

  // Two deletions at once: the second waits for the lock, and finds no row (ADR-0011).
  it('answers that there is no account when its row is already gone', async () => {
    const { steps, identity, deleteMyAccount } = start();
    const stranger: SignedInAccount = {
      ...ANA_SESSION,
      id: '2c4e6a8b-0d1f-4e3a-9b5c-7d9e1f3a5b7c',
    };

    await expect(deleteMyAccount().execute(stranger)).rejects.toThrow(
      new CodedError(CODES.ACCOUNT_NOT_FOUND),
    );
    expect(steps).toEqual(['begin', 'lock', 'rollback']);
    expect(identity.deleteUser).not.toHaveBeenCalled();
  });

  // ADR-0011: if Identity Platform fails, nothing is deleted, and the person can try again.
  it.each([CODES.IDENTITY_PROVIDER_UNAVAILABLE, CODES.IDENTITY_PROVIDER_FAILED])(
    'rolls everything back and answers the error of Identity Platform: %s',
    async (code) => {
      const { steps, tables, deleteMyAccount } = start({ deleteUser: code });

      await expect(deleteMyAccount().execute(ANA_SESSION)).rejects.toThrow(new CodedError(code));
      expect(steps).toEqual(['begin', 'lock', 'photos', 'delete', 'deleteUser', 'rollback']);
      expect(tables.account(ANA)).toEqual(settingsOf('ana_cocina'));
    },
  );

  // The user is already gone, as after a deletion in the console: keeping the row would leave an
  // account that nobody can sign in to, or delete, through the API.
  it('deletes the row when Identity Platform no longer has the user', async () => {
    const { steps, tables, deleteMyAccount } = start({
      deleteUser: CODES.IDENTITY_USER_NOT_FOUND,
    });

    await deleteMyAccount().execute(ANA_SESSION);

    expect(steps).toEqual(['begin', 'lock', 'photos', 'delete', 'deleteUser', 'commit']);
    expect(tables.account(ANA)).toBeUndefined();
  });

  it('asks nothing of Identity Platform when the photos fail, and rolls back', async () => {
    const { steps, tables, identity, deleteMyAccount } = start({
      photosFail: CODES.IDENTITY_PROVIDER_FAILED,
    });

    await expect(deleteMyAccount().execute(ANA_SESSION)).rejects.toThrow(
      new CodedError(CODES.IDENTITY_PROVIDER_FAILED),
    );
    expect(steps).toEqual(['begin', 'lock', 'photos', 'rollback']);
    expect(tables.account(ANA)).toBeDefined();
    expect(identity.deleteUser).not.toHaveBeenCalled();
  });

  // ADR-0011: the user is gone and the row stays, so there is nothing to try again with. A coded
  // error, for Sentry, with no uid and no cause (D-SENTRY).
  it('answers its own code when the commit fails after the user was deleted', async () => {
    const { tables, deleteMyAccount } = start();
    const commitFails: AccountSettingsStore = {
      ...tables.store,
      inTransaction: (work) =>
        tables.store.inTransaction(async (transaction) => {
          await work(transaction);
          throw new Error('The commit failed.');
        }),
    };

    const failure: unknown = await deleteMyAccount(commitFails)
      .execute(ANA_SESSION)
      .catch((error: unknown) => error);

    expect(failure).toEqual(new CodedError(CODES.ACCOUNT_DELETION_NOT_COMMITTED));
    expect((failure as Error).cause).toBeUndefined();
    expect(JSON.stringify(failure)).not.toContain(ANA);
    // The commit failed, so the row stays, now with no user in Identity Platform.
    expect(tables.account(ANA)).toBeDefined();
  });

  it('lets an error before the user was deleted through as it is', async () => {
    const { tables, identity, deleteMyAccount } = start();
    const lockFails: AccountSettingsStore = {
      ...tables.store,
      inTransaction: () => Promise.reject(new Error('The pool is closed.')),
    };

    await expect(deleteMyAccount(lockFails).execute(ANA_SESSION)).rejects.toThrow(
      'The pool is closed.',
    );
    expect(identity.deleteUser).not.toHaveBeenCalled();
  });

  // As the sign-up (D-SIGNUPBUSY): each deletion holds a connection while Identity Platform answers,
  // so a slow Identity Platform must not take every connection of the pool.
  it('refuses a third deletion while two wait for Identity Platform, before touching the store', async () => {
    const { steps, identity, deleteMyAccount } = start();
    const answers: (() => void)[] = [];
    identity.deleteUser.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          answers.push(resolve);
        }),
    );
    const useCase = deleteMyAccount();
    const first = useCase.execute(ANA_SESSION);
    const second = useCase.execute({ ...ANA_SESSION, id: BEA });
    await vi.waitFor(() => {
      expect(answers).toHaveLength(2);
    });
    const before = [...steps];

    await expect(useCase.execute(ANA_SESSION)).rejects.toMatchObject({
      code: CODES.ACCOUNT_DELETION_BUSY,
    });
    expect(steps).toEqual(before);

    for (const answer of answers) answer();
    await Promise.all([first, second]);
  });

  it('takes a deletion again once one of the two has finished', async () => {
    const { tables, deleteMyAccount } = start();
    const useCase = deleteMyAccount();

    await useCase.execute(ANA_SESSION);
    await useCase.execute({ ...ANA_SESSION, id: BEA });

    expect(tables.account(ANA)).toBeUndefined();
    expect(tables.account(BEA)).toBeUndefined();
  });
});
