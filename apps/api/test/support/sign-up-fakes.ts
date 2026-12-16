import type { InvitationState } from '@cocotta/domain';
import { vi } from 'vitest';

import type { AccountIds } from '../../src/accounts/application/ports/account-ids.js';
import type {
  IdentityProvider,
  NewIdentityUser,
} from '../../src/accounts/application/ports/identity-provider.js';
import type { InvitationCodeHash } from '../../src/accounts/application/ports/invitation-code-hash.js';
import type {
  NewAccount,
  SignUpStore,
  SignUpTransaction,
} from '../../src/accounts/application/ports/sign-up-store.js';
import type { Clock } from '../../src/shared/clock/clock.js';
import { CodedError } from '../../src/shared/errors/coded-error.js';
import { fakeIdentity } from './fakes.js';

// Stand-ins for the ports of the sign-up, for the tests that run without Docker. Each one writes
// what it was asked into the same list of steps, so that a test can read their order. The
// integration tests use the real ones, against Postgres and the Auth emulator.

/** An invitation as the table keeps it, by the text of its code instead of its hash. */
export interface FakeInvitation extends InvitationState {
  readonly createdAt: Date;
}

interface StoreState {
  invitations: Map<string, FakeInvitation>;
  aliasKeys: Set<string>;
  accounts: NewAccount[];
}

function copyOf(state: StoreState): StoreState {
  return {
    invitations: new Map(state.invitations),
    aliasKeys: new Set(state.aliasKeys),
    accounts: [...state.accounts],
  };
}

/** The hash of the fake: the code itself, as bytes, so that a test can read it back. */
export const fakeCodeHash: InvitationCodeHash = {
  of: (code) => new TextEncoder().encode(code),
};

function codeOf(hash: Uint8Array): string {
  return new TextDecoder().decode(hash);
}

/**
 * The tables of the sign-up, in memory. A transaction works on a copy, which replaces the tables
 * when it commits and is thrown away when it rolls back. `failCommit` makes the next commit fail
 * after its work resolved, as a connection lost at that moment would.
 */
export function fakeSignUpStore(
  steps: string[],
  { invitations = {} }: { invitations?: Record<string, FakeInvitation> } = {},
) {
  let state: StoreState = {
    invitations: new Map(Object.entries(invitations)),
    aliasKeys: new Set(),
    accounts: [],
  };
  let failCommit = false;

  function transactionOn(draft: StoreState): SignUpTransaction {
    return {
      spendInvitation: (hash, now) => {
        steps.push('spend');
        const invitation = draft.invitations.get(codeOf(hash));
        const spendable =
          invitation !== undefined &&
          invitation.usedAt === null &&
          invitation.takenEmailAttempts < 3 &&
          invitation.createdAt <= now &&
          invitation.expiresAt > now;
        if (spendable) draft.invitations.set(codeOf(hash), { ...invitation, usedAt: now });
        return Promise.resolve(spendable);
      },
      findInvitation: (hash) => {
        steps.push('find');
        return Promise.resolve(draft.invitations.get(codeOf(hash)));
      },
      reserveAliasKey: (key) => {
        steps.push('reserve');
        if (draft.aliasKeys.has(key)) return Promise.resolve(false);
        draft.aliasKeys.add(key);
        return Promise.resolve(true);
      },
      insertAccount: (account) => {
        steps.push('insert');
        draft.accounts.push(account);
        return Promise.resolve();
      },
    };
  }

  const store = {
    async inTransaction<T>(work: (transaction: SignUpTransaction) => Promise<T>): Promise<T> {
      steps.push('begin');
      const draft = copyOf(state);
      let result: T;
      try {
        result = await work(transactionOn(draft));
      } catch (error) {
        steps.push('rollback');
        throw error;
      }
      if (failCommit) {
        steps.push('commit failed');
        throw new Error('The fake lost its connection while committing.');
      }
      steps.push('commit');
      state = draft;
      return result;
    },
    countTakenEmailAttempt: vi.fn((hash: Uint8Array): Promise<number | undefined> => {
      steps.push('count');
      const invitation = state.invitations.get(codeOf(hash));
      if (invitation?.usedAt !== null) return Promise.resolve(undefined);
      const takenEmailAttempts = Math.min(invitation.takenEmailAttempts + 1, 3);
      state.invitations.set(codeOf(hash), { ...invitation, takenEmailAttempts });
      return Promise.resolve(takenEmailAttempts);
    }),
  } satisfies SignUpStore;

  return {
    store,
    failNextCommit: () => {
      failCommit = true;
    },
    invitation: (code: string) => state.invitations.get(code),
    aliasKeys: () => [...state.aliasKeys],
    accounts: () => [...state.accounts],
  };
}

/** Ids that say in which order they were given: `account-1`, `account-2`… */
export function fakeAccountIds(): AccountIds {
  let given = 0;
  return {
    next: () => {
      given += 1;
      return `account-${String(given)}`;
    },
  };
}

export function fixedClock(instant: Date): Clock {
  return { now: () => instant };
}

/**
 * The identity provider of the sign-up: `createUser` and `deleteUser` work, or fail with the code
 * given, which is thrown when they are called, as the adapter throws it. Both write their step.
 */
export function fakeSignUpIdentity(
  steps: string[],
  { createUser, deleteUser }: { createUser?: string; deleteUser?: string } = {},
) {
  return {
    ...fakeIdentity(),
    createUser: vi.fn(({ uid }: NewIdentityUser): Promise<string> => {
      steps.push('createUser');
      return createUser === undefined
        ? Promise.resolve(uid)
        : Promise.reject(new CodedError(createUser));
    }),
    deleteUser: vi.fn((): Promise<void> => {
      steps.push('deleteUser');
      return deleteUser === undefined
        ? Promise.resolve()
        : Promise.reject(new CodedError(deleteUser));
    }),
  } satisfies IdentityProvider;
}
